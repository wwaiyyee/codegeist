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

import { learn, screen, proposalTask } from "../src/evolution/learning";
test("memory counts a shared parent once and never conditions on held-out outcomes", () => {
  const rawRuns = fixtures();
  rawRuns[0].output.findings = [];
  rawRuns[1].output.findings = [];
  const e = {
    id: "first",
    batch: "shared",
    datasetVersion: "synthetic-1",
    baseline: { id: "parent" },
    candidate: { config: { instructions: "Only check blockers" } },
    rawRuns,
  } as unknown as Experiment;
  const history = [e, { ...e, id: "second" }];
  const memory = learn(history, "parent");
  expect(memory.missed).toEqual({ rollback: 1 });
  expect(memory.childMisses).toEqual({ rollback: 2 });
  expect(memory.rejected[0].reasons).toContain("recall below gate");
  expect(proposalTask("Coverage audit", memory)).toContain("rollback");
  rawRuns[13].output.findings = [];
  e.status = "failed";
  e.gateReasons = ["held-out secret"];
  expect(learn(history, "parent")).toEqual(memory);
  expect(JSON.stringify(memory)).not.toMatch(/TEST-|secret/);
  expect(learn(history, "different").batches).toBe(0);
  expect(learn([{ ...e, rawRuns: rawRuns.slice(1) }], "parent").evaluated).toBe(
    0,
  );
});
test("invalid and duplicate citations count as development errors", () => {
  const rawRuns = fixtures();
  rawRuns[0].output.findings[0].evidenceIds = ["INVALID"];
  rawRuns[1].output.findings.push(rawRuns[1].output.findings[0]);
  const e = {
    id: "trial",
    datasetVersion: "synthetic-1",
    baseline: { id: "p" },
    candidate: { config: { instructions: "proposed" } },
    rawRuns,
  } as unknown as Experiment;
  const m = learn([e], "p");
  expect(m.missed).toEqual({ rollback: 1 });
  expect(m.extra).toEqual({ rollback: 1 });
  expect(m.childExtras).toEqual({ rollback: 1 });
});
test("screen blocks paraphrased tunnel vision, missed targets and repeated methods", () => {
  const config = (instructions: string) => ({
    instructions,
    budget: 3,
    retrievalStrategy: "issues" as const,
  });
  const parent = config("Investigate all visible release risks.");
  const memory = {
    ...learn([], "p"),
    missed: { context: 1 },
    rejected: [
      {
        instructions: "Compare context and testing evidence",
        reasons: ["recall below gate"],
      },
    ],
  };
  const check = (text: string) =>
    screen(config(text), parent, [], memory, "Evidence contrast");
  expect(
    check("Trace downstream dependencies of the confirmed impediment"),
  ).toMatch(/Narrow/);
  expect(check("Contrast regression tests with release checks")).toMatch(
    /Missing development/,
  );
  expect(check("Contrast context with regression results")).toMatch(
    /Repeated reasoning/,
  );
  expect(check("Check context and recovery")).toMatch(/assigned/);
  expect(
    check(
      "Contrast missing context with evidence of recovery. Cite only supported risks.",
    ),
  ).toBeNull();
  expect(check("Compare context and testing evidence")).toMatch(
    /Repeated wording/,
  );
});

test("the context/testing distinction is learned from errors, not injected in every proposal", () => {
  const cold = learn([], "parent");
  expect(proposalTask("Coverage audit", cold)).not.toContain(
    "absent test information",
  );
  const prior = {
    ...cold,
    missed: { context: 2 },
    childExtras: { testing: 5 },
  };
  expect(proposalTask("Coverage audit", prior)).toContain(
    "absent test information",
  );
  expect(proposalTask("Coverage audit", prior)).toContain("context finding");
});
test("a promoted version inherits only its own development observations", () => {
  const rawRuns = fixtures();
  rawRuns[1].output.findings = [];
  const trial = {
    id: "e1",
    baseline: { id: "old" },
    candidate: { id: "new", config: { instructions: "test" } },
    rawRuns,
    datasetVersion: "synthetic-1",
  } as unknown as Experiment;
  const result = learn([trial], "new");
  expect(result.missed).toEqual({ rollback: 1 });
  expect(result.evaluated).toBe(0);
  expect(result.rejected).toEqual([]);
});
