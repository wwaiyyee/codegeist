import type { Experiment } from "../evolution/engine";
import { replay } from "../evolution/score";
import { datasetVersion, totalRuns } from "../evolution/cases";
export function ensureCurrent(
  reviewer: boolean,
  active: string,
  expected: string,
) {
  if (!reviewer || active !== expected)
    throw Error("Unauthorized or stale request");
}
export function eligible(e: Experiment, active: string) {
  if (
    e.baseline.id !== active ||
    e.status !== "eligible" ||
    e.datasetVersion !== datasetVersion ||
    !e.candidate ||
    e.candidate.parentId !== active ||
    e.rawRuns.length !== totalRuns ||
    e.gateReasons.length
  )
    throw Error("Ineligible");
  if (replay(e.rawRuns).some((m) => m.reasons.length))
    throw Error("Gate failure");
  return e.candidate;
}
