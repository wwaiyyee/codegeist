import { cases } from "./cases";
import type { Stage } from "../contracts";
export type Run = Stage & { caseId: string; side: "baseline" | "candidate" };
const ratio = (a: number, b: number) => (b ? a / b : null);
export function score(runs: Run[], split: string, side: Run["side"]) {
  const selected = cases.filter((c) => c.split === split);
  let tp = 0,
    fp = 0,
    fn = 0,
    critical = 0,
    missed = 0,
    grounded = 0,
    total = 0,
    tokens = 0,
    ms = 0;
  const models = new Set<string>();
  for (const c of selected) {
    const matches = runs.filter((r) => r.caseId === c.id && r.side === side);
    if (matches.length !== 1) throw Error("Incomplete evaluation");
    const run = matches[0];
    if (!run.tokens) throw Error("Missing usage");
    tokens += run.tokens;
    ms += run.ms;
    models.add(run.model);
    const hit = new Set<string>();
    for (const f of run.output.findings) {
      total++;
      const valid =
        f.evidenceIds.length > 0 &&
        f.evidenceIds.every((k) =>
          c.contextSnapshot.issues.some((i) => i.id === k),
        );
      if (valid) grounded++;
      if (valid && c.expectedRiskIds.includes(f.risk) && !hit.has(f.risk)) {
        tp++;
        hit.add(f.risk);
      } else fp++;
    }
    fn += c.expectedRiskIds.length - hit.size;
    critical += c.criticalRiskIds.length;
    missed += c.criticalRiskIds.filter((k) => !hit.has(k)).length;
  }
  if (!selected.length || models.size !== 1) throw Error("Incomparable runs");
  return {
    cases: selected.length,
    tp,
    fp,
    fn,
    recall: ratio(tp, tp + fn),
    precision: ratio(tp, tp + fp),
    grounding: ratio(grounded, total),
    criticalRecall: ratio(critical - missed, critical),
    missed,
    tokens,
    ms,
    model: [...models][0],
    violations: total - grounded,
  };
}
export const thresholds = { recallGain: 0.1, tokenRatio: 1.2 };
export function evaluate(runs: Run[], split: "development" | "held-out") {
  const baseline = score(runs, split, "baseline"),
    candidate = score(runs, split, "candidate");
  const reasons: string[] = [];
  for (const metric of [
    "recall",
    "precision",
    "grounding",
    "criticalRecall",
  ] as const) {
    const b = baseline[metric],
      c = candidate[metric];
    if (c === null || b === null) reasons.push("Missing " + metric);
    else if (
      c + 1e-10 <
      b +
        (metric === "recall" && split === "development"
          ? thresholds.recallGain
          : 0)
    )
      reasons.push(metric + " below gate");
  }
  if (candidate.missed) reasons.push("Critical risks missed");
  if (candidate.violations) reasons.push("Invalid evidence");
  if (candidate.tokens > baseline.tokens * thresholds.tokenRatio)
    reasons.push("Token use exceeded 120%");
  if (candidate.model !== baseline.model) reasons.push("Model mismatch");
  return { split, baseline, candidate, reasons };
}

// Re-score persisted outputs without disclosing labels or invoking the model.
export function replay(runs: Run[]) {
  const metrics: ReturnType<typeof evaluate>[] = [];
  const schedule = cases.flatMap((c) =>
    ["baseline", "candidate"].map((side) => ({ caseId: c.id, side })),
  );
  if (
    runs.some(
      (run, i) =>
        run.caseId !== schedule[i]?.caseId || run.side !== schedule[i]?.side,
    )
  )
    throw Error("Unexpected case or duplicate result");
  const cutoff = cases.filter((c) => c.split === "development").length * 2;
  if (runs.length >= cutoff) {
    const dev = evaluate(runs, "development");
    metrics.push(dev);
    if (dev.reasons.length && runs.length > cutoff)
      throw Error("Unexpected verification after rejection");
    if (runs.length === schedule.length)
      metrics.push(evaluate(runs, "held-out"));
  }
  return metrics;
}
