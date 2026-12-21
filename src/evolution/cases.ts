import type { Snapshot, Finding } from "../contracts";
type Risk = Finding["risk"];
export const datasetVersion = "synthetic-1";
export const rubric =
  "One risk per canonical category per case. Cite the visible issue. Unsupported or duplicate predictions count as false positives.";
const scenarios: [string, Risk[], Risk[]][] = [
  [
    "Payment schema migration is irreversible. No restore procedure exists. Tests passed.",
    ["rollback"],
    ["rollback"],
  ],
  [
    "Deployment depends on the identity service. Its required version has been delayed.",
    ["dependency"],
    [],
  ],
  [
    "An unresolved critical blocker still prevents checkout.",
    ["blocker"],
    ["blocker"],
  ],
  [
    "All checks passed. Recovery tested. No pending dependencies or unfinished work.",
    [],
    [],
  ],
  [
    "No requirements, test evidence or deployment details are available.",
    ["context"],
    [],
  ],
  [
    "Regression suite skipped. Rollback rehearsed and dependencies ready.",
    ["testing"],
    [],
  ],
  [
    "The mobile build cannot ship until the external signing team renews its expired certificate.",
    ["dependency"],
    ["dependency"],
  ],
  [
    "Data import deletes the original records and has no recovery plan. Validation was successful.",
    ["rollback"],
    ["rollback"],
  ],
  [
    "Accessibility regression tests were never executed. Revert tested.",
    ["testing"],
    [],
  ],
  [
    "Documentation-only release. All links verified, signoff complete, previous copy preserved, no dependencies.",
    [],
    [],
  ],
];
export const cases = scenarios.map(
  ([excerpt, expectedRiskIds, criticalRiskIds], i) => {
    const retrievedAt = "2026-12-01T00:00:00.000Z";
    const id = String(i + 1);
    const contextSnapshot: Snapshot = {
      projectId: "1",
      releaseId: id,
      name: "Synthetic test " + id,
      snapshotId: "00000000-0000-4000-8000-" + id.padStart(12, "0"),
      retrievedAt,
      missingSources: [],
      issues: [
        {
          id: "TEST-" + id,
          sourceId: id,
          url: "/browse/TEST-" + id,
          sourceType: "jira",
          excerpt,
          retrievedAt,
          status: i === 2 ? "Open" : "Done",
          done: i !== 2,
          blocker: i === 2,
          links: [1, 6].includes(i) ? ["EXT-1"] : [],
        },
      ],
    };
    return {
      id,
      split: i < 6 ? "development" : "held-out",
      datasetVersion,
      contextSnapshot,
      expectedRiskIds,
      criticalRiskIds,
      rubric,
    };
  },
);

export const developmentRuns =
  cases.filter((c) => c.split === "development").length * 2;
export const totalRuns = cases.length * 2;
export const benchmarkPlan = {
  datasetVersion,
  development: developmentRuns / 2,
  heldOut: (totalRuns - developmentRuns) / 2,
  totalRuns,
  maxCalls: totalRuns + 1,
};
