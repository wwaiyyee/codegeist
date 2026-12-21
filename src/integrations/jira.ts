import { limits } from "../contracts";
import api, { route } from "@forge/api";
import { collect } from "./context";
export async function contextFor(project: string, release: string) {
  const client = api.asUser();
  const version = await client.requestJira(
    route`/rest/api/3/version/${release}`,
  );
  if (!version.ok) throw Error("Release unavailable");
  return collect(
    project,
    release,
    await version.json(),
    async (nextPageToken) => {
      const response = await client.requestJira(route`/rest/api/3/search/jql`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jql: `project = ${project} AND fixVersion = ${release} ORDER BY key ASC`,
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
      });
      if (!response.ok)
        throw Error(
          response.status === 429 ? "Rate limited" : "Search unavailable",
        );
      return response.json();
    },
  );
}
