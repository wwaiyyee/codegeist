import { expiry, retained } from "../storage/retention";
import Resolver from "@forge/resolver";
import { kvs } from "@forge/kvs";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { uuid, short, risk } from "../contracts";
import { access } from "./access";
import { authorized } from "../orchestration/assessments";
import {
  active,
  historyKey,
  key,
  locked,
  now,
  read,
  recent,
} from "../storage/store";

const submission = z.strictObject({
  assessmentId: uuid,
  findingId: uuid,
  correction: short,
  evidenceIds: z.array(short).min(1).max(4),
  expected: risk.or(z.literal("none")),
  certainty: z
    .enum(["unchanged", "confirmed", "uncertain"])
    .default("unchanged"),
});
export type Feedback = z.infer<typeof submission> & {
  id: string;
  actor: string;
  reviewStatus: "pending" | "verified" | "rejected";
  reviewer: string | null;
  observed: string;
  wasUncertain: boolean;
  createdAt: string;
};
export const audit = (
  p: string,
  actor: string,
  action: string,
  targetId: string,
  previousVersionId: string | null = null,
  newVersionId: string | null = null,
) => {
  const id = randomUUID();
  return {
    k: historyKey(p, "audit", id),
    value: {
      id,
      projectId: p,
      actor,
      action,
      targetId,
      previousVersionId,
      newVersionId,
      timestamp: now(),
    },
  };
};
export async function checked(p: string, id: string) {
  const f = await read<Feedback>(key(p, "feedback", id));
  if (!retained(f.createdAt)) throw Error("Correction expired");
  const a = await authorized(p, f.assessmentId);
  return { f, claim: a.findings.find((row) => row.id === f.findingId)?.claim };
}
export function feedback(r: Resolver) {
  r.define("getActiveVersion", async ({ context }) => {
    const { p, reviewer } = await access(context);
    return { version: await active(p), reviewer };
  });
  r.define("submitFeedback", async ({ context, payload }) => {
    const { p, actor } = await access(context);
    const input = submission.parse(payload);
    const a = await authorized(p, input.assessmentId);
    const finding = a.findings.find((f) => f.id === input.findingId);
    if (
      a.actor !== actor ||
      !finding ||
      a.status !== "complete" ||
      input.evidenceIds.some((k) => !a.data.issues.some((i) => i.id === k))
    )
      throw Error("Invalid correction");
    const id = randomUUID();
    const f: Feedback = {
      ...input,
      id,
      actor,
      reviewStatus: "pending",
      reviewer: null,
      observed: finding.risk,
      wasUncertain: finding.uncertainty,
      createdAt: now(),
    };
    const event = audit(p, actor, "Submitted correction", id);
    await kvs
      .transact()
      .set(key(p, "feedback", id), f, undefined, expiry(f.createdAt))
      .set(
        historyKey(p, "corrections", id),
        { id },
        undefined,
        expiry(f.createdAt),
      )
      .set(event.k, event.value)
      .execute();
    return { id };
  });
  r.define("listFeedback", async ({ context }) => {
    const { p } = await access(context, true);
    const rows = await recent<{ id: string }>(key(p, "corrections"));
    const items = await Promise.allSettled(
      rows.slice(0, 5).map((row) => checked(p, row.id)),
    );
    return {
      items: items.flatMap((i) =>
        i.status === "fulfilled"
          ? [{ ...i.value.f, claim: i.value.claim }]
          : [],
      ),
      hidden: items.some((i) => i.status === "rejected"),
    };
  });
  r.define("reviewFeedback", async ({ context, payload }) => {
    const { p, actor } = await access(context, true);
    const { id, decision } = z
      .strictObject({ id: uuid, decision: z.enum(["verified", "rejected"]) })
      .parse(payload);
    return locked(key(p, "review", id), async () => {
      const { f } = await checked(p, id);
      if (f.reviewStatus !== "pending") throw Error("Already reviewed");
      const event = audit(p, actor, "Correction " + decision, id);
      await kvs
        .transact()
        .set(
          key(p, "feedback", id),
          {
            ...f,
            reviewer: actor,
            reviewStatus: decision,
          },
          undefined,
          expiry(f.createdAt),
        )
        .set(event.k, event.value)
        .execute();
      return { id };
    });
  });
  r.define("listAudit", async ({ context }) => {
    const { p } = await access(context, true);
    return { items: await recent(key(p, "audit")) };
  });
}
