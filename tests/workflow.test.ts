import { expect, test, vi } from "vitest";
import type Resolver from "@forge/resolver";
import type { AsyncEvent } from "@forge/events";
import { randomUUID } from "node:crypto";
import { cases } from "../src/evolution/cases";
import { active, key } from "../src/storage/store";
import { worker } from "../src/orchestration/jobs";
import { experiments } from "../src/evolution/resolvers";
import { registry } from "../src/governance/registry";
import type { Assessment } from "../src/contracts";

const { db, push, runRole } = vi.hoisted(() => ({
  db: new Map(),
  push: vi.fn(),
  runRole: vi.fn(),
}));
vi.mock("@forge/kvs", () => ({
  WhereConditions: { beginsWith: (s: string) => s },
  kvs: {
    query: () => ({
      where: () => ({
        limit: () => ({ getMany: async () => ({ results: [] }) }),
      }),
    }),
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
  checked: async () => ({
    f: {
      reviewStatus: "verified",
      reviewer: "admin",
      observed: "testing",
      expected: "rollback",
    },
  }),
  audit: () => ({ k: "audit", value: {} }),
}));
vi.mock("../src/orchestration/inference", () => ({
  runRole,
  generate: async (
    _schema: unknown,
    _instruction: string,
    input: { objective: string },
  ) => ({
    output: {
      hypothesis: "test",
      config: {
        instructions:
          (
            {
              "Coverage audit": "Checklist for all risk categories",
              "Evidence contrast": "Contrast testing evidence",
              "Failure paths": "Trace failure paths for rollback",
            } as Record<string, string>
          )[input.objective] ?? "test",
        retrievalStrategy: "links",
        budget: 3,
      },
    },
  }),
}));

test("duplicate queue events do not re-run completed stages", async () => {
  const id = randomUUID(),
    k = key("1", "assessment", id);
  const version = await active("1");
  db.set(k, {
    status: "queued",
    createdAt: new Date().toISOString(),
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

test("three siblings share controls, verify separately and branch from the human choice", async () => {
  const methods: Record<string, (arg: any) => Promise<any>> = {};
  const resolver = {
    define: (name: string, fn: (typeof methods)[string]) => {
      methods[name] = fn;
    },
  } as unknown as Resolver;
  experiments(resolver);
  registry(resolver);
  const first = await active("1");
  const payload = { feedbackId: randomUUID(), parentId: first.id, count: 3 };
  db.set("genesis:attempts", 48);
  await expect(methods.startExperiment({ payload })).rejects.toThrow(
    "Insufficient attempt allowance",
  );
  db.delete("genesis:attempts");
  const { ids } = await methods.startExperiment({ payload });
  expect(ids).toHaveLength(3);
  await expect(methods.startExperiment({ payload })).rejects.toThrow("running");
  runRole.mockClear();
  runRole.mockImplementation(async (_role, data, config) => {
    const c = cases.find((c) => c.contextSnapshot === data)!;
    const omit =
      c === cases[0] &&
      (config.instructions === first.config.instructions ||
        config.instructions === "Checklist for all risk categories");
    return {
      model: "fixture",
      ms: 5,
      tokens: 10,
      output: {
        summary: "test",
        unknowns: [],
        findings: omit
          ? []
          : c.expectedRiskIds.map((risk) => ({
              risk,
              evidenceIds: [data.issues[0].id],
            })),
      },
    };
  });
  for (let step = 0; step <= 20; step++)
    for (const id of ids) {
      const event = {
        queueName: "genesis-work",
        jobId: id,
        eventId: randomUUID(),
        body: { project: "1", id, type: "experiment", step },
      } as AsyncEvent;
      await worker(event);
      await worker(event);
    }
  const entries = ids.map((id: string) => db.get(key("1", "experiment", id)));
  expect(entries.map((e: any) => e.status)).toEqual([
    "rejected",
    "eligible",
    "eligible",
  ]);
  expect(runRole).toHaveBeenCalledTimes(10 + 6 + 10 + 10);
  expect(await active("1")).toEqual(first);
  const approve = (i: number) =>
    methods.approveCandidate({
      payload: { expectedActiveVersionId: first.id, experimentId: ids[i] },
    });
  await expect(approve(0)).rejects.toThrow();
  await approve(2);
  await expect(approve(1)).rejects.toThrow();
  const winner = await active("1");
  expect(winner.id).toBe(entries[2].candidate.id);
  await expect(methods.startExperiment({ payload })).rejects.toThrow(
    "Parent changed",
  );
  const child = await methods.startExperiment({
    payload: { ...payload, parentId: winner.id, count: 1 },
  });
  expect(db.get(key("1", "experiment", child.id)).baseline).toEqual(winner);
  await methods.rollback({
    payload: {
      expectedActiveVersionId: winner.id,
      versionId: first.id,
      reason: "test complete",
    },
  });
  expect(await active("1")).toEqual(first);
});

import { parseLimit, reserve } from "../src/storage/store";
import { expiry, retained, retentionDays } from "../src/storage/retention";
test("budget rejects invalid overrides and blocks attempts beyond the limit", async () => {
  expect(["0", "1", "91", "-1", "bad", "90"].map(parseLimit)).toEqual([
    0, 1, 0, 0, 0, 90,
  ]);
  db.set("genesis:attempts", 89);
  await reserve();
  await expect(reserve()).rejects.toThrow("limit reached");
  expect(db.get("genesis:attempts")).toBe(90);
  db.delete("genesis:attempts");
});
test("rewrites never renew retention and expired reports are hidden during physical deletion", () => {
  const age = retentionDays * 86400000;
  const old = new Date(Date.now() - age - 500).toISOString();
  expect(retained(old)).toBe(false);
  expect(() => expiry(old)).toThrow("expired");
  const recent = new Date(Date.now() - age + 3600000).toISOString();
  expect(expiry(recent).ttl.value).toBeLessThanOrEqual(3600);
});
