import { z } from "zod";
import { randomUUID, createHash } from "node:crypto";
import { limits, id, snapshot, short, Snapshot } from "../contracts";

const version = z.object({
  id,
  projectId: z.coerce.string().pipe(id),
  name: short,
  archived: z.boolean(),
});
const row = z.object({
  id,
  key: short,
  fields: z.object({
    project: z.object({ id }),
    fixVersions: z.array(z.object({ id })),
    summary: short,
    description: z.unknown().optional(),
    status: z.object({ name: short, statusCategory: z.object({ key: short }) }),
    priority: z.object({ name: short }).nullish(),
    issuelinks: z
      .array(
        z.object({
          inwardIssue: z.object({ key: short }).optional(),
          outwardIssue: z.object({ key: short }).optional(),
        }),
      )
      .optional(),
  }),
});
const page = z.object({
  issues: z.array(row).max(limits.issues + 1),
  isLast: z.boolean().optional(),
  nextPageToken: short.or(z.string().max(4096)).optional(),
});
function excerpt(value: unknown, depth = 0): string {
  if (depth > 8 || !value || typeof value !== "object") return "";
  const node = value as { text?: unknown; content?: unknown };
  if (typeof node.text === "string") return node.text.slice(0, limits.excerpt);
  return Array.isArray(node.content)
    ? node.content
        .slice(0, 12)
        .map((v) => excerpt(v, depth + 1))
        .join(" ")
        .slice(0, limits.excerpt)
    : "";
}
export function digest(s: Snapshot) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        s.projectId,
        s.releaseId,
        s.name,
        s.missingSources,
        s.issues.map(({ retrievedAt, ...rest }) => rest),
      ]),
    )
    .digest("hex");
}
export async function collect(
  projectId: string,
  releaseId: string,
  raw: unknown,
  search: (token?: string) => Promise<unknown>,
) {
  const v = version.parse(raw);
  if (v.projectId !== projectId || v.id !== releaseId || v.archived)
    throw Error("Release unavailable");
  const retrievedAt = new Date().toISOString();
  const issues: Snapshot["issues"] = [];
  const missing = new Set<string>();
  let token: string | undefined;
  for (let n = 0; n < 4; n++) {
    const result = page.parse(await search(token));
    for (const item of result.issues) {
      const f = item.fields;
      if (
        f.project.id !== projectId ||
        !f.fixVersions.some((x) => x.id === releaseId)
      )
        throw Error("Issue outside release");
      if (issues.length === limits.issues) {
        missing.add("Issue limit reached");
        break;
      }
      if (issues.some((i) => i.sourceId === item.id))
        throw Error("Duplicate issue");
      if (!f.priority || !f.issuelinks || !f.description)
        missing.add("Some issue fields are missing");
      const links = (f.issuelinks ?? []).flatMap((l) =>
        l.inwardIssue
          ? [l.inwardIssue.key]
          : l.outwardIssue
            ? [l.outwardIssue.key]
            : [],
      );
      if (links.length > 4) missing.add("Links truncated");
      issues.push({
        id: item.key,
        sourceId: item.id,
        sourceType: "jira",
        url: "/browse/" + item.key,
        retrievedAt,
        excerpt: (f.summary + " " + excerpt(f.description))
          .trim()
          .slice(0, limits.excerpt),
        status: f.status.name,
        done: f.status.statusCategory.key === "done",
        blocker: f.priority?.name.toLowerCase() === "blocker",
        links: links.slice(0, 4),
      });
    }
    token = result.nextPageToken;
    if (result.isLast || !token) {
      if (!result.isLast) missing.add("Pagination incomplete");
      break;
    }
    if (n === 3 || issues.length === limits.issues) {
      missing.add("Issue limit reached");
      break;
    }
  }
  if (!issues.length) missing.add("No visible issues");
  if (
    issues.some((i) =>
      i.links.some((key) => !issues.some((other) => other.id === key)),
    )
  )
    missing.add("Linked issues outside snapshot");
  return snapshot.parse({
    projectId,
    releaseId,
    name: v.name,
    snapshotId: randomUUID(),
    retrievedAt,
    issues,
    missingSources: [...missing],
  });
}
