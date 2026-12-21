import { learn, methods } from "./learning";
import { isDeepStrictEqual } from "node:util";
import { replay, thresholds } from "./score";
import Resolver from "@forge/resolver";
import { kvs } from "@forge/kvs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { uuid } from "../contracts";
import { checked, audit } from "../governance/feedback";
import { access } from "../governance/access";
import {
  active,
  attemptLimit,
  key,
  historyKey,
  now,
  read,
  recent,
  locked,
} from "../storage/store";
import { enqueue } from "../orchestration/jobs";
import { Experiment } from "./engine";
import { datasetVersion, benchmarkPlan } from "./cases";

async function history(p: string) {
  const refs = await recent<{ id: string; siblings?: string[] }>(
    key(p, "experiments"),
  );
  const ids = new Set(
    refs.slice(0, 10).flatMap((ref) => ref.siblings ?? [ref.id]),
  );
  return Promise.all(
    Array.from(ids, (id) => read<Experiment>(key(p, "experiment", id))),
  );
}
export function experiments(r: Resolver) {
  r.define("startExperiment", async ({ context, payload }) => {
    const { actor, p } = await access(context, true);
    const { feedbackId, count, parentId } = z
      .strictObject({
        feedbackId: uuid,
        count: z.union([z.literal(1), z.literal(3)]).default(1),
        parentId: uuid.optional(),
      })
      .parse(payload);
    const { f } = await checked(p, feedbackId);
    if (f.reviewStatus !== "verified" || !f.reviewer)
      throw Error("Verification required");
    await active(p);
    return locked(key(p, "govern"), async () => {
      const baseline = await active(p);
      if ((count === 3 || parentId) && parentId !== baseline.id)
        throw Error("Parent changed");
      const current = await kvs.get<string | string[]>(key(p, "latest"));
      for (const prior of !current
        ? []
        : Array.isArray(current)
          ? current
          : [current]) {
        const old = await read<Experiment>(key(p, "experiment", prior));
        if (["queued", "running"].includes(old.status)) {
          if (Date.now() - Date.parse(old.updatedAt) < 900000)
            throw Error("Experiment running");
          await kvs.set(key(p, "experiment", prior), {
            ...old,
            status: "failed",
            gateReasons: ["Queue timed out"],
          });
        }
      }
      const used = (await kvs.get<number>("genesis:attempts")) ?? 0;
      const required = count + ((count + 1) * benchmarkPlan.totalRuns) / 2;
      if (used + required > attemptLimit)
        throw Error("Insufficient attempt allowance");
      const learning = learn(await history(p), baseline.id);
      const objectives = Object.keys(methods);
      const focuses =
        count === 1
          ? [objectives[learning.batches % objectives.length]]
          : objectives;
      const ids = focuses.map(() => randomUUID());
      const batch = randomUUID();
      const tx = kvs.transact().set(key(p, "latest"), ids);
      const entries = focuses.map((focus, i) => {
        const id = ids[i];
        const e: Experiment = {
          id,
          batch,
          focus,
          learning,
          actor,
          projectId: p,
          feedbackId,
          baseline,
          datasetVersion,
          createdAt: now(),
          updatedAt: now(),
          signal: {
            observed: f.observed,
            expected: f.expected,
            wasUncertain: f.wasUncertain ?? false,
            certainty: f.certainty ?? "unchanged",
          },
          status: "queued",
          step: 0,
          metrics: [],
          gateReasons: [],
          rawRuns: [],
        };
        const event = audit(p, actor, "Experiment started", id);
        const k = key(p, "experiment", id);
        tx.set(k, e)
          .set(historyKey(p, "experiments", id), { id, siblings: ids })
          .set(event.k, event.value);
        return e;
      });
      await tx.execute();
      for (const e of entries) {
        try {
          await enqueue({ project: p, id: e.id, step: 0, type: "experiment" });
        } catch {
          await kvs.set(key(p, "experiment", e.id), {
            ...e,
            status: "failed",
            gateReasons: ["Queue unavailable"],
          });
        }
      }
      return { id: ids[0], ids, batch };
    });
  });
  r.define("getExperiment", async ({ context, payload }) => {
    const { p } = await access(context, true);
    const { id } = z.strictObject({ id: uuid }).parse(payload);
    return read<Experiment>(key(p, "experiment", id));
  });
  r.define("listExperiments", async ({ context }) => {
    const { p } = await access(context, true);
    const rows = await history(p);
    const current = await active(p);
    return {
      learning: learn(rows, current.id),
      attempts: (await kvs.get<number>("genesis:attempts")) ?? 0,
      limit: attemptLimit,
      plan: { ...benchmarkPlan, ...thresholds },
      items: rows.map(({ rawRuns, ...e }) => {
        const saved = { ...e, runs: rawRuns.length };
        if (e.datasetVersion !== datasetVersion)
          return {
            ...saved,
            check: "Archived dataset. Showing saved results.",
          };
        try {
          const metrics = replay(rawRuns);
          const mismatch = !isDeepStrictEqual(metrics, e.metrics);
          const incomplete =
            ["approved", "eligible"].includes(e.status) &&
            (metrics.length !== 2 || metrics.some((m) => m.reasons.length));
          return {
            ...saved,
            metrics,
            check:
              mismatch || incomplete
                ? "Stored decision requires investigation."
                : null,
          };
        } catch {
          return {
            ...saved,
            check: "Run order or token data could not be verified.",
          };
        }
      }),
    };
  });
}
