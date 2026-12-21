import type { Experiment } from "./engine";
import type { Config } from "../contracts";
import { cases, datasetVersion } from "./cases";
import { replay, type Run } from "./score";

const development = cases.filter((c) => c.split === "development");
type Counts = Record<string, number>;
function count(map: Counts, name: string) {
  map[name] = (map[name] ?? 0) + 1;
}
function errors(
  runs: Run[],
  side: Run["side"],
  misses: Counts,
  extras: Counts,
) {
  for (const c of development) {
    const pending = new Set(c.expectedRiskIds);
    const run = runs.find((r) => r.side === side && r.caseId === c.id)!;
    for (const f of run.output.findings) {
      const supported =
        f.evidenceIds.length > 0 &&
        f.evidenceIds.every((id) =>
          c.contextSnapshot.issues.some((issue) => issue.id === id),
        );
      if (!supported || !pending.delete(f.risk)) count(extras, f.risk);
    }
    for (const risk of pending) count(misses, risk);
  }
}

// Only aggregate category counts and configurations leave this boundary.
// Ignore overall status, reviewer text and verification results, even for rejected prompts.
export function learn(history: Experiment[], parent: string) {
  const controls = new Set<string>();
  const missed: Counts = {},
    extra: Counts = {},
    childMisses: Counts = {},
    childExtras: Counts = {};
  const rejected: { instructions: string; reasons: string[] }[] = [];
  let evaluated = 0;
  for (const e of history) {
    if (
      e.datasetVersion !== datasetVersion ||
      (e.baseline.id !== parent && e.candidate?.id !== parent) ||
      !e.candidate
    )
      continue;
    if (e.screeningReason && !e.rawRuns.length) {
      rejected.push({
        instructions: e.candidate.config.instructions,
        reasons: [e.screeningReason],
      });
      continue;
    }
    const runs = e.rawRuns.filter((r) =>
      development.some((c) => c.id === r.caseId),
    );
    if (runs.length !== development.length * 2) continue;
    try {
      const [dev] = replay(runs);
      if (!dev || dev.baseline.model !== dev.candidate.model) continue;
      if (e.candidate.id === parent) {
        errors(runs, "candidate", missed, extra);
        controls.add(e.id);
        continue;
      }
      const batch = e.batch ?? e.id;
      if (!controls.has(batch)) {
        errors(runs, "baseline", missed, extra);
        controls.add(batch);
      }
      evaluated++;
      errors(runs, "candidate", childMisses, childExtras);
      if (dev.reasons.length)
        rejected.push({
          instructions: e.candidate.config.instructions,
          reasons: dev.reasons,
        });
    } catch {
      continue;
    }
  }
  return {
    batches: controls.size,
    evaluated,
    missed,
    extra,
    childMisses,
    childExtras,
    rejected,
  };
}
export type Learning = ReturnType<typeof learn>;

export const methods = {
  "Coverage audit":
    "Use a category checklist to scan each issue independently for overlooked risks before deduplication.",
  "Evidence contrast":
    "Compare explicit adverse evidence with reassuring or resolved evidence. Separate missing context from proven defects.",
  "Failure paths":
    "Trace a plausible failure path from each observed condition to its consequence. Remove unsupported causal links.",
};
export function proposalTask(focus: string | undefined, learning?: Learning) {
  const method =
    methods[focus as keyof typeof methods] ??
    "Improve broad risk discovery using cited evidence.";
  const gaps = Object.keys(learning?.missed ?? {});
  const commonFalseAlarms = Object.keys(learning?.childExtras ?? {}).sort(
    (a, b) => learning!.childExtras[b] - learning!.childExtras[a],
  );
  return [
    "Write a reusable investigation instruction and a falsifiable hypothesis for ANY Jira release. Return a complete replacement retaining broad coverage and issue citations.",
    "The correction is one historical observation, never a fact about future releases. Do not assume a blocker, a dependency, or a defect exists. Avoid specializing in a single category. Do not add tools, policies or secrets.",
    "Use this distinctive reasoning method in the instruction: " + method,
    "Use the explicit method term from the following list that matches the assigned method: checklist, contrast, failure path.",
    "Development counts are aggregate errors. Address missed categories only when supported. Do not predict a risk merely because it was missed. Avoid false positives and previously rejected methods. Never include test IDs, scores or benchmark references.",
    gaps.length
      ? "Explicitly address these missed categories in your instruction: " +
        gaps.join(", ") +
        "."
      : "",
    commonFalseAlarms.length
      ? "Require direct evidence before claiming previously overreported risks, especially " +
        commonFalseAlarms[0] +
        "."
      : "",
    gaps.includes("context")
      ? "Include a conditional rule in the instruction: if a cited information gap prevents release assessment, report a context finding. Ordinary silence alone does not prove an operational failure."
      : "",
    gaps.includes("context") && commonFalseAlarms.includes("testing")
      ? "Differentiate absent test information from direct evidence of skipped or failed tests. Avoid double counting the same gap."
      : "",
    "Distinguish a documented absence of necessary evidence from an unspecified detail. Use concise English under 290 characters per field.",
  ].join(" ");
}

const concepts: Record<string, RegExp> = {
  blocker: /block(?:er|ing)|impediment|showstopper|obstacle/,
  dependency: /dependen|linked|upstream|downstream|prerequisit/,
  rollback: /rollback|revert|recover|restor|undo/,
  testing: /test|regression|quality assurance/,
  context:
    /context|missing (?:information|evidence|details)|insufficient (?:information|evidence|details)|information gap/,
  other: /\bother\b|uncategorized/,
};
const words = (text: string) =>
  new Set(text.toLowerCase().match(/[a-z]{4,}/g) ?? []);
function overlap(a: Set<string>, b: Set<string>) {
  const hits = [...a].filter((x) => b.has(x)).length;
  return hits / Math.max(1, a.size + b.size - hits);
}
function profile(text: string) {
  const lower = text.toLowerCase();
  return Object.keys(concepts).filter((k) => concepts[k].test(lower));
}
const strategies = [
  /checklist|enumerat|categor(?:y|ies)|systematic|each risk type|risk types|coverage audit/,
  /contrast|compar|weigh|counterevidence|disprov|contradict|reassur|resolved|against/,
  /caus(?:e|al)|consequence|failure (?:path|mode|chain)|trace|impact|lead to|effect/,
];
export function screen(
  config: Config,
  parent: Config,
  siblings: Config[],
  learning?: Learning,
  focus?: string,
) {
  const text = config.instructions.toLowerCase();
  const topics = profile(text);
  const prior = [parent, ...siblings, ...(learning?.rejected ?? [])];
  if (
    prior.some(
      (c) =>
        c.instructions.trim().toLowerCase() === text.trim() ||
        overlap(words(c.instructions), words(text)) >= 0.7,
    )
  )
    return "Repeated wording from the parent, a sibling or a rejected proposal.";
  if (/\btest-\d+|synthetic test|benchmark|held[- ]out/i.test(text))
    return "Benchmark-specific instructions cannot be evaluated.";
  if (
    topics.includes("blocker") &&
    topics.every((k) => k === "blocker" || k === "dependency")
  )
    return "Narrow blocker strategy. Broader release coverage is required.";
  const index = Object.keys(methods).indexOf(focus ?? "");
  if (index >= 0 && !strategies[index].test(text))
    return "The proposed instruction does not express its assigned investigation method.";
  const signature = (s: string) =>
    strategies.map((m) => Number(m.test(s.toLowerCase()))).join("");
  if (
    signature(text) !== "000" &&
    prior.some(
      (c) =>
        signature(c.instructions) === signature(text) &&
        overlap(new Set(profile(c.instructions)), new Set(topics)) >= 0.8,
    )
  )
    return "Repeated reasoning method and risk coverage.";
  const absent = Object.keys(learning?.missed ?? {}).filter(
    (k) => !topics.includes(k),
  );
  if (absent.length) return "Missing development focus: " + absent.join(", ");
  return null;
}
