import { randomUUID } from "node:crypto";
import { kvs } from "@forge/kvs";
import { Version, mutation } from "../contracts";
import { generate, runRole } from "../orchestration/inference";
import { cases, developmentRuns, totalRuns } from "./cases";
import { Run, evaluate } from "./score";
import { key, now, read } from "../storage/store";

export type Experiment = {
  id: string;
  batch?: string;
  focus?: string;
  projectId: string;
  feedbackId: string;
  actor: string;
  createdAt: string;
  updatedAt: string;
  datasetVersion: string;
  baseline: Version;
  candidate?: Version;
  signal: {
    observed: string;
    expected: string;
    wasUncertain: boolean;
    certainty: string;
  };
  hypothesis?: string;
  rawRuns: Run[];
  metrics: ReturnType<typeof evaluate>[];
  gateReasons: string[];
  status:
    "queued" | "running" | "eligible" | "failed" | "rejected" | "approved";
  step: number;
};
export async function advance(
  p: string,
  id: string,
  step: number,
  next: () => Promise<unknown>,
) {
  const k = key(p, "experiment", id);
  const e = await read<Experiment>(k);
  if (e.step !== step || !["queued", "running"].includes(e.status)) return;
  const save = () => kvs.set(k, { ...e, updatedAt: now() });
  try {
    e.status = "running";
    if (!step) {
      const configs = e.batch ? key(p, "configs", e.batch) : "";
      const previous = configs
        ? ((await kvs.get<Version["config"][]>(configs)) ?? [])
        : [];
      const { output } = await generate(
        mutation,
        "Propose a short improved Jira investigation instruction and hypothesis from a verified category and certainty correction. None means false positive. Do not introduce tools, rules or secrets. Focus on the requested objective. Avoid repeating the parent or sibling configurations. Keep each string under 240 characters.",
        {
          baseline: e.baseline.config,
          correction: e.signal,
          objective: e.focus,
          previous,
        },
      );
      if (configs) {
        const nextConfig = output.config;
        if (
          [e.baseline.config, ...previous].some(
            (c) =>
              c.budget === nextConfig.budget &&
              c.retrievalStrategy === nextConfig.retrievalStrategy &&
              c.instructions.trim().toLowerCase() ===
                nextConfig.instructions.trim().toLowerCase(),
          )
        ) {
          e.status = "rejected";
          e.gateReasons = ["Duplicate configuration. No benchmark needed."];
          await save();
          return;
        }
        await kvs.set(configs, [...previous, nextConfig]);
      }
      e.candidate = {
        ...e.baseline,
        id: randomUUID(),
        parentId: e.baseline.id,
        config: output.config,
        createdAt: now(),
      };
      e.hypothesis = output.hypothesis;
    } else {
      const c = cases[Math.floor((step - 1) / 2)];
      const side = step % 2 ? "baseline" : "candidate";
      const version = e[side];
      if (!version) throw Error("Missing candidate");
      // The queue serializes all model work. Reuse only a fresh parent run in this batch.
      const cache =
        side === "baseline" && e.batch
          ? key(p, "control", e.batch + ":" + step)
          : "";
      const prior = cache
        ? await kvs.get<Awaited<ReturnType<typeof runRole>>>(cache)
        : undefined;
      const stage =
        prior ??
        (await runRole(
          "Investigation",
          c.contextSnapshot,
          version.config,
          "",
          [],
        ));
      if (cache && !prior) await kvs.set(cache, stage);
      e.rawRuns.push({ ...stage, side, role: "Investigation", caseId: c.id });
      if (step === developmentRuns || step === totalRuns) {
        const result = evaluate(
          e.rawRuns,
          step === developmentRuns ? "development" : "held-out",
        );
        e.metrics.push(result);
        e.gateReasons = result.reasons;
        if (result.reasons.length) e.status = "rejected";
        else if (step === totalRuns) e.status = "eligible";
      }
    }
    e.step++;
    await save();
    if (e.status === "running") await next();
  } catch {
    e.status = "failed";
    e.gateReasons = [
      "Run interrupted or invalid. Check model availability, token usage and budget.",
    ];
    await save();
  }
}
