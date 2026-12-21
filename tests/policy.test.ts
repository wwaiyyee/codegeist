import { expect, test } from "vitest";
import { ground, decide } from "../src/policies/release";
import { Snapshot, Stage } from "../src/contracts";
const stages = Array(4).fill({
  output: { findings: [], unknowns: [] },
}) as Stage[];
test("only complete evidence is eligible and blockers override uncertainty", () => {
  const data = { issues: [], missingSources: [] } as unknown as Snapshot;
  expect(decide(data, stages).recommendation).toBe("REVIEW_REQUIRED");
  data.issues = [
    { id: "A-1", done: false, blocker: true } as Snapshot["issues"][number],
  ];
  expect(decide(data, []).recommendation).toBe("HOLD");
  data.issues[0].done = true;
  expect(decide(data, stages).recommendation).toBe("ELIGIBLE");
});
test("unsupported findings become unknowns", () => {
  const out = ground(
    {
      summary: "test",
      unknowns: [],
      findings: [
        {
          severity: "high",
          claim: "x",
          evidenceIds: ["A-2"],
          risk: "testing",
          uncertainty: false,
          recommendedAction: "test",
        },
      ],
    },
    ["A-1"],
  );
  expect(out.findings).toHaveLength(0);
  expect(out.unknowns).toHaveLength(1);
});
