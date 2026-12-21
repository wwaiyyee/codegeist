import { z } from "zod";
export const id = z.string().regex(/^\d{1,20}$/);
export const uuid = z.uuid();
export const short = z.string().trim().min(1).max(300);
export const limits = { issues: 12, excerpt: 360 };
export const evidence = z.object({
  id: z.string().regex(/^[A-Z][A-Z0-9_]*-\d+$/),
  sourceType: z.literal("jira"),
  sourceId: id,
  url: z.string().startsWith("/browse/"),
  excerpt: z.string().max(limits.excerpt),
  retrievedAt: z.iso.datetime(),
  status: short,
  done: z.boolean(),
  blocker: z.boolean(),
  links: z.array(z.string().max(70)).max(4),
});
export const snapshot = z.object({
  projectId: id,
  releaseId: id,
  name: short,
  snapshotId: uuid,
  retrievedAt: z.iso.datetime(),
  issues: z.array(evidence).max(limits.issues),
  missingSources: z.array(short).max(20),
});
export type Snapshot = z.infer<typeof snapshot>;
export const request = z.strictObject({
  releaseId: id,
  question: z.string().trim().max(300).default(""),
});
export const risk = z.enum([
  "rollback",
  "dependency",
  "blocker",
  "testing",
  "context",
  "other",
]);
export const config = z.strictObject({
  instructions: short,
  retrievalStrategy: z.enum(["issues", "links"]),
  budget: z.number().int().min(1).max(4),
});
export const mutation = z.strictObject({ hypothesis: short, config });
export const finding = z.strictObject({
  risk,
  severity: z.enum(["critical", "high", "medium", "low"]),
  claim: short,
  evidenceIds: z.array(short).min(1).max(4),
  uncertainty: z.boolean(),
  recommendedAction: short,
});
export const report = z.strictObject({
  summary: short,
  unknowns: z.array(short).max(3),
  findings: z.array(finding).max(4),
});
export type Config = z.infer<typeof config>;
export type Report = z.infer<typeof report>;
export type Finding = z.infer<typeof finding>;
export const roles = [
  "Investigation",
  "Red team",
  "Scenario",
  "Decision",
] as const;
export type Stage = {
  role: string;
  output: Report;
  tokens: number | null;
  ms: number;
  model: string;
};
export type Version = {
  id: string;
  parentId: string | null;
  role: "Investigation";
  config: Config;
  createdAt: string;
  allowedTools: never[];
};
export type Assessment = {
  id: string;
  projectId: string;
  releaseId: string;
  actor: string;
  version: Version;
  data: Snapshot;
  hash: string;
  question: string;
  createdAt: string;
  updatedAt: string;
  status: "queued" | "running" | "complete" | "failed";
  stages: Stage[];
  reason?: string;
  recommendation?: string;
  policyReasons?: string[];
  findings: (Finding & { id: string })[];
};
