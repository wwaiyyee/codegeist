import { expect, test } from "vitest";
import { cases } from "../src/evolution/cases";
import { score, evaluate, Run } from "../src/evolution/score";
import { mutation } from "../src/contracts";
function fixtures(): Run[] {
  return cases.flatMap((c) =>
    (["baseline", "candidate"] as const).map((side) => ({
      side,
      caseId: c.id,
      model: "fixture",
      ms: 1,
      tokens: 100,
      role: "Investigation",
      output: {
        summary: "test",
        unknowns: [],
        findings: c.expectedRiskIds.map((risk) => ({
          risk,
          severity: "high" as const,
          uncertainty: false,
          claim: "test",
          recommendedAction: "check",
          evidenceIds: ["TEST-" + c.id],
        })),
      },
    })),
  );
}
test("equal development results fail, held-out parity passes", () => {
  const runs = fixtures();
  expect(evaluate(runs, "development").reasons).toContain("recall below gate");
  expect(evaluate(runs, "held-out").reasons).toEqual([]);
  runs[0].output.findings = [];
  expect(evaluate(runs, "development").reasons).toEqual([]);
});
test("unsupported citations are false positives and missed critical risks", () => {
  const runs = fixtures();
  runs[1].output.findings[0].evidenceIds = ["FAKE-1"];
  expect(score(runs, "development", "candidate")).toMatchObject({
    tp: 4,
    fp: 1,
    fn: 1,
    missed: 1,
  });
  expect(evaluate(runs, "development").reasons).toContain("Invalid evidence");
});
test("undefined precision, missing usage and incomplete runs cannot pass", () => {
  const runs = fixtures();
  runs.forEach((r) => (r.output.findings = []));
  expect(evaluate(runs, "development").reasons).toContain("Missing precision");
  runs[0].tokens = null;
  expect(() => evaluate(runs, "development")).toThrow();
  expect(() => evaluate([], "held-out")).toThrow();
});
test("reject changes to protected settings", () => {
  expect(
    mutation.safeParse({
      hypothesis: "test",
      config: {
        instructions: "test",
        retrievalStrategy: "links",
        budget: 2,
        tools: ["write"],
      },
    }).success,
  ).toBe(false);
});

import { ensureCurrent, eligible } from "../src/governance/rules";
import type { Experiment } from "../src/evolution/engine";
test("reviewer authority and current version are mandatory", () => {
  expect(() => ensureCurrent(false, "one", "one")).toThrow();
  expect(() => ensureCurrent(true, "two", "one")).toThrow();
  ensureCurrent(true, "one", "one");
});
test("promotion recomputes both gates from raw results", () => {
  const e = {
    status: "eligible",
    datasetVersion: "synthetic-1",
    baseline: { id: "a" },
    candidate: { id: "b", parentId: "a" },
    rawRuns: fixtures(),
    gateReasons: [],
  } as unknown as Experiment;
  expect(() => eligible(e, "a")).toThrow();
  e.rawRuns[0].output.findings = [];
  expect(eligible(e, "a").id).toBe("b");
  expect(() => eligible(e, "b")).toThrow();
  e.rawRuns[13].output.findings = [];
  expect(() => eligible(e, "a")).toThrow();
});

import { replay } from "../src/evolution/score";
test("replay uses only completed pairs and stops after a failed development gate", () => {
  const runs = fixtures();
  expect(replay(runs.slice(0, 11))).toEqual([]);
  expect(replay(runs.slice(0, 12))[0].reasons).toContain("recall below gate");
  expect(() => replay(runs)).toThrow();
  runs[0].output.findings = [];
  expect(replay(runs).map((m) => m.split)).toEqual(["development", "held-out"]);
  expect(() => replay([runs[0], runs[0]])).toThrow();
});
