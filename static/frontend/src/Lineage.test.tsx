import { fireEvent, render, screen } from "@testing-library/react";
import { Lineage, Decision, layout } from "./Lineage";
import type { Experiment } from "./Experiments";

const config = {
  instructions: "Review release evidence",
  retrievalStrategy: "issues",
  budget: 2,
};
const root = { id: "root", parentId: null, config };
const active = {
  id: "accepted",
  parentId: "root",
  config: { ...config, instructions: "Inspect blockers" },
};
const plan = {
  development: 6,
  heldOut: 4,
  recallGain: 0.1,
  tokenRatio: 1.2,
  totalRuns: 20,
  datasetVersion: "sample",
};
const score = {
  cases: 6,
  recall: 1,
  precision: 1,
  grounding: 1,
  criticalRecall: 1,
  tokens: 22,
  missed: 0,
  ms: 12,
};
const trial: Experiment = {
  id: "trial-a",
  baseline: root,
  candidate: active,
  status: "approved",
  runs: 20,
  actor: "reviewer",
  createdAt: "",
  updatedAt: "",
  metrics: [],
  gateReasons: [],
};
const rejected: Experiment = {
  ...trial,
  id: "trial-b",
  status: "rejected",
  runs: 12,
  candidate: {
    ...active,
    id: "sibling",
    config: { ...config, instructions: "Shorter instruction" },
  },
  metrics: [
    {
      split: "development",
      baseline: score,
      candidate: { ...score, recall: 0.8 },
      reasons: ["recall below gate"],
    },
  ],
  gateReasons: ["recall below gate"],
};
const queued = {
  ...trial,
  id: "trial-c",
  status: "queued",
  baseline: active,
  candidate: undefined,
  runs: 0,
};
test("branches use the recorded baseline even after rollback and avoid duplicate approved nodes", () => {
  const data = layout(root, [active, root], [queued, rejected, trial]);
  expect(data.columns).toBe(3);
  expect(data.rows).toBe(2);
  expect(data.nodes.map((n) => n.id)).toEqual([
    "root",
    "accepted",
    "trial-trial-c",
    "sibling",
  ]);
  expect(data.nodes[1].children[0].parent).toBe(active.id);
});
test("tree and stats select real experiment identifiers and retain rejected branches", () => {
  const choose = jest.fn();
  render(
    <Lineage
      active={active}
      versions={[root]}
      trials={[trial, rejected]}
      selected={trial.id}
      plan={plan}
      choose={choose}
    />,
  );
  fireEvent.click(screen.getByText("Shorter instruction"));
  expect(choose).toHaveBeenCalledWith("trial-b");
  fireEvent.click(screen.getByText("Stats"));
  expect(screen.getByText("-20 pp recall")).toBeTruthy();
  fireEvent.click(screen.getByText("accepted"));
  expect(choose).toHaveBeenLastCalledWith("trial-a");
});
test("explains skipped held-out data and unreachable gains without inventing scores", () => {
  render(<Decision trial={rejected} active={root.id} plan={plan} />);
  expect(screen.getByText(/Held-out cases were skipped/)).toBeTruthy();
  expect(screen.getByText(/too high/)).toBeTruthy();
  expect(screen.getByText("Not run")).toBeTruthy();
});

test("Compare isolates a batch and never substitutes development for held-out scores", () => {
  const choose = jest.fn();
  render(
    <Lineage
      active={root}
      versions={[]}
      trials={[
        { ...trial, batch: "one" },
        { ...rejected, batch: "one" },
        { ...queued, batch: "two" },
      ]}
      selected={trial.id}
      plan={plan}
      choose={choose}
    />,
  );
  fireEvent.click(screen.getByText("Compare"));
  expect(screen.getByText(/2 candidates/)).toBeTruthy();
  expect(screen.queryByText("trial-c")).toBeNull();
  fireEvent.click(screen.getByText("sibling"));
  expect(choose).toHaveBeenCalledWith("trial-b");
  expect(screen.getByText("80.0%")).toBeTruthy();
  fireEvent.click(screen.getByText("Held-out"));
  expect(screen.queryByText("80.0%")).toBeNull();
});

test("trend marks compare the selected metric with its paired baseline", () => {
  const choose = jest.fn();
  render(
    <Lineage
      active={root}
      versions={[]}
      trials={[rejected]}
      selected={rejected.id}
      plan={plan}
      choose={choose}
    />,
  );
  fireEvent.click(screen.getByText("Stats"));
  expect(screen.getByText("100.0% → 80.0%")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Tokens" }));
  fireEvent.click(screen.getByText("22 → 22"));
  expect(choose).toHaveBeenCalledWith(rejected.id);
});
