import { kvs, WhereConditions } from "@forge/kvs";
import { randomUUID } from "node:crypto";
import type { Version } from "../contracts";

export const now = () => new Date().toISOString();
export const key = (p: string, kind: string, id = "") =>
  "g:" + p + ":" + kind + ":" + id;
export async function read<T>(k: string) {
  const data = await kvs.get<T>(k);
  if (!data) throw Error("Record unavailable");
  return data;
}
export async function recent<T>(prefix: string) {
  const page = await kvs
    .query()
    .where("key", WhereConditions.beginsWith(prefix))
    .limit(20)
    .getMany<T>();
  return page.results.map((r) => r.value);
}
export function historyKey(p: string, kind: string, id: string) {
  return key(p, kind, String(9999999999999 - Date.now()) + ":" + id);
}
export async function locked<T>(k: string, action: () => Promise<T>) {
  await kvs.set(k, true, {
    keyPolicy: "FAIL_IF_EXISTS",
    ttl: { value: 1, unit: "MINUTES" },
  });
  try {
    return await action();
  } finally {
    await kvs.delete(k);
  }
}
export async function active(p: string) {
  const k = key(p, "active");
  const old = await kvs.get<Version>(k);
  if (old) return old;
  return locked(key(p, "govern"), async () => {
    const existing = await kvs.get<Version>(k);
    if (existing) return existing;
    const seed: Version = {
      id: randomUUID(),
      parentId: null,
      role: "Investigation",
      createdAt: now(),
      allowedTools: [],
      config: {
        instructions:
          "Identify concrete release risks from visible evidence. Cite the affected issue for every finding.",
        retrievalStrategy: "issues",
        budget: 3,
      },
    };
    await kvs
      .transact()
      .set(k, seed)
      .set(key(p, "version", seed.id), seed)
      .set(historyKey(p, "approved", seed.id), seed)
      .execute();
    return seed;
  });
}
export function parseLimit(value: string | undefined) {
  if (value === undefined) return 90;
  return /^([0-9]|[1-8][0-9]|90)$/.test(value) ? Number(value) : 0;
}
export const attemptLimit = parseLimit(process.env.GENESIS_ATTEMPT_LIMIT);
export async function reserve() {
  await locked("genesis:budget-lock", async () => {
    const count = (await kvs.get<number>("genesis:attempts")) ?? 0;
    if (count >= attemptLimit)
      throw Error("Installation attempt limit reached");
    await kvs.set("genesis:attempts", count + 1);
  });
}
