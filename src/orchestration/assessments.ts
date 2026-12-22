import { expiry, retained } from "../storage/retention";
import { access } from "../governance/access";
import Resolver from "@forge/resolver";
import { kvs } from "@forge/kvs";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { request, Assessment, uuid, roles } from "../contracts";
import { contextFor } from "../integrations/jira";
import { digest } from "../integrations/context";
import { identity } from "../integrations/releases";
import { active, key, historyKey, now, read, recent } from "../storage/store";
import { enqueue } from "./jobs";

export async function authorized(project: string, id: string) {
  const a = await read<Assessment>(key(project, "assessment", id));
  if (!retained(a.createdAt)) throw Error("Assessment expired");
  const current = await contextFor(project, a.releaseId);
  if (
    a.data.issues.some(
      (i) => !current.issues.some((j) => j.sourceId === i.sourceId),
    )
  )
    throw Error("Evidence access changed");
  return a;
}
export function assessments(r: Resolver) {
  r.define("startAssessment", async ({ context, payload }) => {
    const {
      accountId: actor,
      extension: {
        project: { id: p },
      },
    } = identity.parse(context);
    const { releaseId, question, hash, requestId } = request
      .extend({
        confirmed: z.literal(true),
        hash: z.string().regex(/^[a-f0-9]{64}$/),
        requestId: uuid,
      })
      .parse(payload);
    const data = await contextFor(p, releaseId);
    if (hash !== digest(data) || !data.issues.length)
      return { error: "Refresh the preview and review the current issues." };
    const version = await active(p);
    const id = randomUUID();
    const k = key(p, "assessment", id);
    const a: Assessment = {
      id,
      actor,
      releaseId,
      projectId: p,
      data,
      hash,
      question,
      version,
      createdAt: now(),
      updatedAt: now(),
      stages: [],
      findings: [],
      status: "queued",
    };
    await kvs.set(key(p, "request", requestId), id, {
      keyPolicy: "FAIL_IF_EXISTS",
      ttl: { value: 1, unit: "DAYS" },
    });
    await kvs
      .transact()
      .set(k, a, undefined, expiry(a.createdAt))
      .set(
        historyKey(p, "assessments", id),
        {
          id,
          actor,
          createdAt: a.createdAt,
          releaseId,
          versionId: version.id,
        },
        undefined,
        expiry(a.createdAt),
      )
      .execute();
    try {
      await enqueue({ id, project: p, type: "assessment", step: 0 });
    } catch {
      await kvs.set(
        k,
        {
          ...a,
          status: "failed",
          reason: "Queue unavailable. Reassess when available.",
        },
        expiry(a.createdAt),
      );
    }
    return { id };
  });
  r.define("getAssessment", async ({ context, payload }) => {
    const { actor: accountId, p } = await access(context);
    const { id } = z.strictObject({ id: uuid }).parse(payload);
    const a = await authorized(p, id);
    if (a.actor !== accountId) throw Error("Private report");
    return { ...a, roles };
  });
  r.define("listAssessments", async ({ context }) => {
    const { actor: accountId, p } = await access(context);
    const rows = await recent<{ id: string; actor: string; createdAt: string }>(
      key(p, "assessments"),
    );
    const own = rows.filter(
      (row) => row.actor === accountId && retained(row.createdAt),
    );
    const items = await Promise.all(
      own.map(async (row) => {
        const report = await kvs.get<Assessment>(key(p, "assessment", row.id));
        if (
          !report ||
          report.actor !== accountId ||
          !retained(report.createdAt)
        )
          return null;
        return { ...row, status: report.status, updatedAt: report.updatedAt };
      }),
    );
    return { items: items.filter(Boolean) };
  });
}
