import type { Snapshot, Report, Stage } from "../contracts";
export function ground(output: Report, keys: string[]) {
  const findings = output.findings.filter((f) =>
    f.evidenceIds.every((k) => keys.includes(k)),
  );
  return {
    ...output,
    findings,
    unknowns:
      findings.length === output.findings.length
        ? output.unknowns
        : ["Excluded unsupported evidence", ...output.unknowns].slice(0, 3),
  };
}
export function decide(data: Snapshot, stages: Stage[]) {
  const blockers = data.issues.filter((i) => i.blocker && !i.done);
  const reasons = new Set(data.missingSources);
  if (!data.issues.length) reasons.add("No visible issues");
  if (data.issues.some((i) => !i.done)) reasons.add("Unfinished work");
  if (stages.length !== 4) reasons.add("Incomplete review");
  for (const { output } of stages) {
    if (output.unknowns.length || output.findings.some((f) => f.uncertainty))
      reasons.add("Unresolved uncertainty");
    if (output.findings.some((f) => ["high", "critical"].includes(f.severity)))
      reasons.add("High impact finding needs review");
  }
  if (blockers.length)
    reasons.add(
      "Open Blocker priority: " + blockers.map((i) => i.id).join(", "),
    );
  return {
    recommendation: blockers.length
      ? "HOLD"
      : reasons.size
        ? "REVIEW_REQUIRED"
        : "ELIGIBLE",
    policyReasons: reasons.size
      ? [...reasons]
      : ["Visible issues complete and no unresolved mandatory checks"],
  };
}
