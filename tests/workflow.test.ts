import { expect, test, vi } from "vitest";
import type Resolver from "@forge/resolver";
import type { AsyncEvent } from "@forge/events";
import { randomUUID } from "node:crypto";
import { cases } from "../src/evolution/cases";
import { active, key } from "../src/storage/store";
import { worker } from "../src/orchestration/jobs";
import { registry } from "../src/governance/registry";
import type { Assessment } from "../src/contracts";

const { db, push, runRole } = vi.hoisted(() => ({
  db: new Map(),
  push: vi.fn(),
  runRole: vi.fn(),
}));
vi.mock("@forge/kvs", () => ({
  kvs: {
    get: async (k: string) => structuredClone(db.get(k)),
    set: async (k: string, v: unknown, opts: { keyPolicy?: string } = {}) => {
      if (opts.keyPolicy === "FAIL_IF_EXISTS" && db.has(k))
        throw Error("Conflict");
      db.set(k, structuredClone(v));
    },
    delete: async (k: string) => db.delete(k),
    transact: () => {
      const writes = new Map();
      return {
        set(k: string, v: unknown) {
          writes.set(k, v);
          return this;
        },
        execute: async () =>
          writes.forEach((v, k) => db.set(k, structuredClone(v))),
      };
    },
  },
}));
vi.mock("@forge/events", () => ({
  Queue: class {
    push = push;
  },
}));
vi.mock("../src/governance/access", () => ({
  access: async () => ({ p: "1", actor: "reviewer", reviewer: true }),
}));
vi.mock("../src/governance/feedback", () => ({
  audit: () => ({ k: "audit", value: {} }),
}));
vi.mock("../src/orchestration/inference", () => ({
  runRole,
  generate: async () => ({
    output: {
      hypothesis: "test",
      config: { instructions: "test", retrievalStrategy: "links", budget: 3 },
    },
  }),
}));

test("duplicate queue events do not re-run completed stages", async () => {
  const id = randomUUID(),
    k = key("1", "assessment", id);
  const version = await active("1");
  db.set(k, {
    status: "queued",
    stages: [],
    findings: [],
    version,
    data: cases[2].contextSnapshot,
  });
  runRole.mockResolvedValue({
    output: { summary: "test", unknowns: [], findings: [] },
    tokens: 10,
    model: "fixture",
    ms: 5,
  });
  for (let step = 0; step < 4; step++) {
    const event = {
      queueName: "genesis-work",
      jobId: id,
      eventId: randomUUID(),
      body: { type: "assessment", id, project: "1", step },
    } as AsyncEvent;
    await worker(event);
    await worker(event);
  }
  const result = db.get(k) as Assessment;
  expect(result.status).toBe("complete");
  expect(result.recommendation).toBe("HOLD");
  expect(runRole).toHaveBeenCalledTimes(4);
  expect(push).toHaveBeenCalledTimes(3);
});
test("one rejected experiment stops before held-out cases", async () => {
  const id = randomUUID(),
    k = key("1", "experiment", id);
  db.set(k, {
    status: "queued",
    baseline: await active("1"),
    step: 0,
    rawRuns: [],
    metrics: [],
  });
  runRole.mockResolvedValue({
    output: { summary: "test", unknowns: [], findings: [] },
    tokens: 10,
    model: "fixture",
    ms: 5,
  });
  for (let step = 0; step <= 13; step++)
    await worker({
      queueName: "genesis-work",
      jobId: id,
      eventId: randomUUID(),
      body: { type: "experiment", id, project: "1", step },
    } as AsyncEvent);
  expect(db.get(k).status).toBe("rejected");
  expect(db.get(k).rawRuns.length).toBe(12);
});
test("rollback restores the previously approved configuration and rejects replay", async () => {
  const first = await active("1");
  const second = { ...first, id: randomUUID(), parentId: first.id };
  db.set(key("1", "active"), second);
  const methods: Record<string, (a: unknown) => Promise<unknown>> = {};
  registry({
    define: (name: string, fn: (typeof methods)[string]) => {
      methods[name] = fn;
    },
  } as unknown as Resolver);
  const args = {
    context: {},
    payload: {
      expectedActiveVersionId: second.id,
      versionId: first.id,
      reason: "trial ended",
    },
  };
  await methods.rollback(args);
  expect(await active("1")).toEqual(first);
  await expect(methods.rollback(args)).rejects.toThrow();
  expect(db.get("audit").reason).toBe("trial ended");
});
