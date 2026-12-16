#!/usr/bin/env bun
/** One-shot restart of the local agent's memora store to resolve its handoff. */
import { memora } from "../../src/index.ts";

const db = process.env.EXP16_LOCAL_DB;
const id = process.env.EXP16_HANDOFF_ID;
const query = process.env.EXP16_QUERY ?? "";
if (!db || !id) throw new Error("missing EXP16_LOCAL_DB or EXP16_HANDOFF_ID");
const memora = new memora({ path: db, noChainRollup: true, recordRecallTraces: false });
const resolved = memora.resolveHandoff(id, "completed");
const recalled = memora.recall(query);
console.log(JSON.stringify({
  pid: process.pid,
  scope: memora.scope,
  resolved,
  activeHandoff: recalled.activeHandoff,
  hitIds: recalled.hits.map((hit) => hit.slip.id),
}));
memora.close();
