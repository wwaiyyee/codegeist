import { reserve } from "./storage/store";
import Resolver from "@forge/resolver";
import api, { route } from "@forge/api";
import { kvs } from "@forge/kvs";
import { identity, releases } from "./integrations/releases";
import { probe } from "./integrations/gemini";

const resolver = new Resolver();
resolver.define("listReleases", async ({ context }) => {
  const project = identity.parse(context).extension.project.id;
  try {
    return await releases(async (start) => {
      const res = await api
        .asUser()
        .requestJira(
          route`/rest/api/3/project/${project}/version?startAt=${start}&maxResults=50&orderBy=-releaseDate`,
        );
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    return {
      error:
        code === "429"
          ? "Jira is busy. Try again in a minute."
          : ["401", "403", "404"].includes(code)
            ? "Check your project access and app permissions."
            : "Could not load Jira releases. Try again.",
    };
  }
});

resolver.define("checkInference", async ({ context }) => {
  const project = identity.parse(context).extension.project.id;
  const res = await api
    .asUser()
    .requestJira(
      route`/rest/api/3/mypermissions?projectId=${project}&permissions=ADMINISTER_PROJECTS`,
    );
  if (
    !res.ok ||
    (await res.json()).permissions?.ADMINISTER_PROJECTS?.havePermission !== true
  )
    return { error: "Only a project administrator can test the connection." };
  const key = process.env.GEMINI_API_KEY;
  if (!key)
    return {
      error: "Set GEMINI_API_KEY in this Forge environment and redeploy.",
    };
  const slot = "genesis:synthetic-check:1";
  const previous = await kvs.get(slot);
  if (previous) return previous;
  try {
    await kvs.set(
      slot,
      { error: "Connection check in progress." },
      { keyPolicy: "FAIL_IF_EXISTS", ttl: { value: 1, unit: "HOURS" } },
    );
  } catch {
    return { error: "Unable to reserve a test. Try again later." };
  }
  try {
    const result = await probe(key, reserve);
    await kvs.set(slot, result);
    return result;
  } catch {
    const failure = {
      error:
        "Gemini check failed. Check model access, quota and key. Retry in an hour.",
    };
    await kvs.set(slot, failure, { ttl: { value: 1, unit: "HOURS" } });
    return failure;
  }
});

import { request, limits } from "./contracts";
import { contextFor } from "./integrations/jira";
import { digest } from "./integrations/context";
resolver.define("previewRelease", async ({ context, payload }) => {
  const project = identity.parse(context).extension.project.id;
  const { releaseId } = request.parse(payload);
  try {
    const data = await contextFor(project, releaseId);
    return { data, hash: digest(data), limits };
  } catch (e) {
    return {
      error:
        e instanceof Error && e.message === "Rate limited"
          ? "Jira rate limit reached. Retry in a minute."
          : "Release unavailable. Refresh and check project access.",
    };
  }
});
import { assessments } from "./orchestration/assessments";
assessments(resolver);
export { worker } from "./orchestration/jobs";
import { feedback } from "./governance/feedback";
feedback(resolver);
import { experiments } from "./evolution/resolvers";
experiments(resolver);
import { registry } from "./governance/registry";
registry(resolver);
export const handler = resolver.getDefinitions();
