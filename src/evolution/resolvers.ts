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

export function experiments(r: Resolver) {
  r.define("startExperiment", async ({ context, payload }) => {
    const { actor, p } = await access(context, true);
    const { feedbackId } = z.strictObject({ feedbackId: uuid }).parse(payload);
    const { f } = await checked(p, feedbackId);
    if (f.reviewStatus !== "verified" || !f.reviewer)
      throw Error("Verification required");
    const baseline = await active(p);
    return locked(key(p, "start"), async () => {
      const current = await kvs.get<string>(key(p, "latest"));
      if (current) {
        const old = await read<Experiment>(key(p, "experiment", current));
        if (
          ["queued", "running"].includes(old.status) &&
          Date.now() - Date.parse(old.updatedAt) < 300000
        )
          throw Error("Experiment running");
      }
      const id = randomUUID();
      const e: Experiment = {
        id,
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
      await kvs
        .transact()
        .set(k, e)
        .set(key(p, "latest"), id)
        .set(historyKey(p, "experiments", id), { id })
        .set(event.k, event.value)
        .execute();
      try {
        await enqueue({ project: p, id, step: 0, type: "experiment" });
      } catch {
        await kvs.set(k, {
          ...e,
          status: "failed",
          gateReasons: ["Queue unavailable"],
        });
      }
      return { id };
    });
  });
  r.define("getExperiment", async ({ context, payload }) => {
    const { p } = await access(context, true);
    const { id } = z.strictObject({ id: uuid }).parse(payload);
    return read<Experiment>(key(p, "experiment", id));
  });
  r.define("listExperiments", async ({ context }) => {
    const { p } = await access(context, true);
    const refs = await recent<{ id: string }>(key(p, "experiments"));
    const rows = await Promise.all(
      refs
        .slice(0, 10)
        .map((ref) => read<Experiment>(key(p, "experiment", ref.id))),
    );
    return {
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
