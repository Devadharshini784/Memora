# Experiment 04 — Result

**Question:** Can memora be passed into a Terrarium child?

**Verdict:** ✅ **PROVEN** for the transport layer.
Terrarium children inherit parent env vars (including `memora_DB`,
`memora_AUTHOR`) and, if the child command runs the memora CLI, the child reads
and writes the same isolated SQLite DB the parent is using.

Out of scope (and explicitly **not proven**): whether an LLM-driven child
(e.g., `opencode run`) *autonomously chooses* to invoke the memora MCP server.
That is a model-behavior question and would require a separate experiment.

## Evidence runs

- `evidence/run-20260517-071007/` — first run; one assertion failed due to a
  too-narrow grep pattern in my assertion (not a behavioral failure — the
  underlying evidence files showed the child write *did* land). Fixed and
  re-ran.
- `evidence/run-20260517-071026/` — final clean run. All 6 assertions PASS.
  `RESULT=PROVEN`. **This is the canonical evidence run.**

## What the canonical run shows

`run-20260517-071026/assertions.txt`:
```
PASS: child-env file written
PASS: child saw memora_DB=…/evidence/run-20260517-071026/memora.db
PASS: child saw memora_AUTHOR=parent-04 (inherited)
PASS: parent inbox contains a message from child-04
PASS: child saw parent-04's earlier message in inherited DB
PASS: isolated DB file exists at $memora_DB
```

### Env inheritance (proves H1)

`run-20260517-071026/child-env.txt`:
```
memora_DB=<repo>/experiments/04-terrarium-memora-inheritance/evidence/run-20260517-071026/memora.db
memora_AUTHOR=parent-04
memora_SESSION=<unset>
EXPERIMENT_EVIDENCE_DIR=<repo>/experiments/04-terrarium-memora-inheritance/evidence/run-20260517-071026
TERRARIUM_RUN_ID=ter_20260517111026828_li7iev
TERRARIUM_DEPTH=2
```

Note `TERRARIUM_DEPTH=2` (parent was `ter_…fw0jy3` at depth 1; child run is
its direct descendant). The memora vars exported by `run.sh` are visible
verbatim inside the child process. Terrarium did nothing special — it
`spawn`s the child agent and the child inherits the calling shell's env.

### Shared-DB read/write (proves H2)

Parent first wrote a message in step 2:
```
parent-04 -> child-04  thread 01KRTT2NV744PJKPJ6X9A6KX72
  ping from parent-04, run=20260517-071026
```

Child, running entirely inside Terrarium, saw it via `memora inbox --all`
(`child-inbox.txt`):
```
01KRTT2NV744PJKPJ6X9A6KX72  pending  2026-05-17T11:10:26  parent-04 -> child-04
  ping from parent-04, run=20260517-071026
```

Child then wrote its own message authored as `child-04`
(`child-send.txt`):
```
01KRTT2PB68ZZHAT8V2HFXVM17  pending  2026-05-17T11:10:27  child-04 -> parent-04
  hello from terrarium child, run=ter_20260517111026828_li7iev
```

Parent, after Terrarium returned, saw it via `memora inbox parent-04 --all`
(`parent-inbox-after.txt`):
```
01KRTT2PB68ZZHAT8V2HFXVM17  pending  2026-05-17T11:10:27  child-04 -> parent-04
  hello from terrarium child, run=ter_20260517111026828_li7iev
```

`child-stats.txt` reports the child saw the same DB path the parent
exported, and counted `messages: 2 pending:2` — both rows, written from
two different processes (parent shell + Terrarium child), via the memora CLI
hitting the same SQLite file.

### Isolation

`home-memora-listing.txt` shows `~/.memora/memora.db` mtime of **May 14**, well
before this experiment ran (May 17). The experiment wrote only to its
`evidence/run-…/memora.db`. No user-global memora state was touched.

No Terrarium global config (`~/.terrarium/…`) was edited. No opencode
config was edited. The agent passed to Terrarium was a script *inside the
experiment directory*; pointing at it required only the `--agent` flag.

## Interpretation

What this proves (transport):
1. **Terrarium children inherit the parent process env.** This is the
   standard POSIX subprocess behavior, and Terrarium does not strip
   `memora_*` (or anything else) on its way down.
2. **A child agent command can be any executable**, not just an LLM driver.
   When the agent is the memora CLI (directly or via a shell wrapper), the
   child *is* a memora user against whatever `memora_DB` points to.
3. **Therefore "passing memora to a Terrarium child" is just**
   `export memora_DB=…; export memora_AUTHOR=…; terrarium --agent <cmd> …`.
   No code changes needed in either memora or Terrarium.

What this does **not** prove:
- That an LLM-driven child (e.g., `opencode run` configured with the memora
  MCP) will choose to call `memora_recall`/`memora_remember` on its own. The
  MCP wiring there lives in the child agent's own config, not in Terrarium.
  Terrarium's contribution is strictly env + arg transport. Verifying LLM
  behavior is a separate, model-dependent experiment (and would belong in
  `eval/` or `bench/`, not here).
- That `~/.memora` is *guaranteed* untouched by all concurrent processes —
  only that this experiment's writes were directed into the isolated DB.

## Repro

```bash
cd <memora-repository>
./experiments/04-terrarium-memora-inheritance/run.sh
# expect: "RESULT=PROVEN" and exit 0
```

Each run produces a fresh `evidence/run-<timestamp>/` so prior runs are
preserved.

## Follow-ups (not done here)

- A sibling experiment in `experiments/0X-…/` that uses `--agent "opencode
  run"` with a memora-MCP-configured opencode and measures: across N runs,
  what fraction of LLM children actually call `memora_recall` and
  `memora_remember`? That's the *behavioral* counterpart to this
  *transport* experiment.
- A variant where the parent passes a *task* that explicitly tells the
  child "first call `memora_recall` for prior context" — to distinguish
  "child can't" from "child won't".
- Wire `memora_SESSION` deliberately so parent+child share a session id and
  their slips group together in `memora ls --session`.
