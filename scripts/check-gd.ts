// Manual acceptance test. Never imported by the Forge app or automated test suite.
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { setTimeout as delay } from "node:timers/promises";
import { collect, digest } from "../src/integrations/context";
import { limits } from "../src/contracts";

const email = process.env.JIRA_EMAIL,
  token = process.env.JIRA_API_TOKEN;
if (!email || !token || !process.argv.includes("--confirm-gd")) {
  console.error(
    "Requires --confirm-gd and local JIRA_EMAIL and JIRA_API_TOKEN. No Jira request made.",
  );
  process.exit(2);
}
const site = process.env.GD_SITE;
if (!site || !/^[a-z0-9-]+\.atlassian\.net$/.test(site))
  throw Error("Set GD_SITE to the authorized GD hostname.");
const root = "https://" + site + "/rest/api/3";
const auth = "Basic " + Buffer.from(email + ":" + token).toString("base64");
async function jira(path: string, method = "GET", body?: unknown) {
  const r = await fetch(root + path, {
    method,
    redirect: "error",
    signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: auth,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw Error(method + " " + path + " returned " + r.status);
  return r.status === 204 ? undefined : await r.json();
}
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
const issuePath = "/issue/GD-1";
const readIssue = () => jira(issuePath + "?fields=project,fixVersions");
const listIds = (issue: any) =>
  issue.fields.fixVersions.map((v: { id: string }) => v.id).sort();
async function main() {
  const issue = await readIssue();
  const project = issue.fields.project;
  check(
    project.key === "GD" &&
      project.name === "Genesis Demo" &&
      issue.key === "GD-1" &&
      /^\d+$/.test(project.id),
    "Project or issue mismatch",
  );
  check(
    issue.fields.fixVersions.some(
      (v: { name: string }) => v.name === "Synthetic Demo 1.0",
    ),
    "Missing original demo version",
  );
  const original = listIds(issue);
  const name = "Genesis TEMP " + randomUUID();
  console.log("Temporary version name for recovery:", name);
  const version = await jira("/version", "POST", {
    name,
    projectId: Number(project.id),
    released: false,
    archived: false,
  });
  const id = String(version.id);
  check(
    /^\d+$/.test(id) && version.name === name,
    "Unexpected create response. Inspect the temporary name in GD.",
  );
  const path = "/version/" + id;
  async function snapshot() {
    return collect(String(project.id), id, await jira(path), (nextPageToken) =>
      jira("/search/jql", "POST", {
        jql:
          "project = " +
          project.id +
          " AND fixVersion = " +
          id +
          " ORDER BY key ASC",
        fields: [
          "project",
          "fixVersions",
          "summary",
          "description",
          "priority",
          "status",
          "issuelinks",
        ],
        maxResults: limits.issues + 1,
        nextPageToken,
      }),
    );
  }
  const change = (action: "add" | "remove") =>
    jira(issuePath, "PUT", { update: { fixVersions: [{ [action]: { id } }] } });
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  let interrupted = false;
  const abort = new AbortController();
  prompt.on("SIGINT", () => {
    interrupted = true;
    abort.abort();
  });
  async function pause(message: string) {
    check(!interrupted, "Interrupted");
    await prompt.question(
      message + " Press Return to continue or Ctrl+C to clean up.\n",
      { signal: abort.signal },
    );
    check(!interrupted, "Interrupted");
  }
  try {
    const empty = await snapshot();
    check(!empty.issues.length, "Unexpected issue in new version");
    await pause(
      "Refresh Genesis in GD. Select the TEMP version and verify no visible issues.",
    );
    await change("add");
    for (let i = 0; i < 12; i++) {
      const data = await snapshot();
      if (
        data.issues.length === 1 &&
        data.issues[0].id === "GD-1" &&
        digest(data) !== digest(empty)
      ) {
        console.log(
          "PASS: Jira returned GD-1 and the Genesis evidence digest changed.",
        );
        await pause(
          "Refresh and reselect the TEMP version. Confirm GD-1 in the UI. Do not click Analyze.",
        );
        return;
      }
      await delay(2000);
    }
    throw Error("Jira search did not reflect the change in time");
  } finally {
    prompt.close();
    const current = await readIssue();
    check(
      current.key === issue.key && current.id === issue.id,
      "Issue moved. Inspect GD manually.",
    );
    if (listIds(current).includes(id)) await change("remove");
    check(
      JSON.stringify(listIds(await readIssue())) === JSON.stringify(original),
      "Version assignments changed. Inspect GD manually.",
    );
    const owned = await jira(path);
    check(
      owned.name === name &&
        String(owned.projectId) === String(project.id) &&
        !owned.released &&
        !owned.archived,
      "Temporary version changed. Review it manually.",
    );
    let related = await jira(path + "/relatedIssueCounts");
    for (let i = 0; i < 5 && related.issuesFixedCount > 0; i++) {
      await delay(1500);
      related = await jira(path + "/relatedIssueCounts");
    }
    check(
      related.issuesFixedCount === 0 &&
        related.issuesAffectedCount === 0 &&
        !related.issueCountWithCustomFieldsShowingVersion &&
        !(related.customFieldUsage ?? []).some(
          (f: { issueCount: number }) => f.issueCount > 0,
        ),
      "Version still referenced. Review GD before cleanup.",
    );
    await jira(path, "DELETE");
    console.log(
      "Cleanup complete. Original Fix versions verified and temporary version deleted.",
    );
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
