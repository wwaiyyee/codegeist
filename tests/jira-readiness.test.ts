import { beforeEach, expect, test, vi } from "vitest";
import { randomUUID } from "node:crypto";
import type Resolver from "@forge/resolver";
import { assessments, authorized } from "../src/orchestration/assessments";
import { access } from "../src/governance/access";
import { contextFor } from "../src/integrations/jira";
import { digest } from "../src/integrations/context";

const { requestJira, get, enqueue } = vi.hoisted(() => ({
  requestJira: vi.fn(),
  get: vi.fn(),
  enqueue: vi.fn(),
}));
vi.mock("@forge/api", () => ({
  default: { asUser: () => ({ requestJira }) },
  route: (parts: TemplateStringsArray, ...args: string[]) =>
    String.raw(parts, ...args),
}));
vi.mock("@forge/kvs", () => ({ kvs: { get } }));
vi.mock("../src/orchestration/jobs", () => ({ enqueue }));
const context = { accountId: "member", extension: { project: { id: "147" } } };
const methods: Record<string, (args: unknown) => Promise<unknown>> = {};
assessments({
  define: (key: string, fn: (typeof methods)[string]) => {
    methods[key] = fn;
  },
} as unknown as Resolver);
const version = {
  id: "89",
  projectId: 147,
  name: "New release",
  archived: false,
};
function issue(n: number) {
  return {
    id: String(n),
    key: "SHIP-" + n,
    fields: {
      summary: "New issue " + n,
      project: { id: "147" },
      fixVersions: [{ id: "89" }],
      priority: { name: "Critical" },
      status: { name: "Ready", statusCategory: { key: "done" } },
      description: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ text: "Evidence " + n }] }],
      },
      issuelinks: [],
    },
  };
}
const ok = (data: unknown) => ({ ok: true, json: async () => data });
function snapshot(...numbers: number[]) {
  requestJira
    .mockResolvedValueOnce(ok(version))
    .mockResolvedValueOnce(ok({ issues: numbers.map(issue), isLast: true }));
}
beforeEach(() => {
  vi.resetAllMocks();
});
test("Jira version membership changes invalidate consent and removed issues block stored evidence", async () => {
  snapshot(10, 11);
  const first = await contextFor("147", "89");
  expect(requestJira.mock.calls[0][0]).toBe("/rest/api/3/version/89");
  expect(JSON.parse(requestJira.mock.calls[1][1].body).jql).toBe(
    "project = 147 AND fixVersion = 89 ORDER BY key ASC",
  );
  expect(first.issues[0]).toMatchObject({
    id: "SHIP-10",
    excerpt: "New issue 10 Evidence 10",
    done: true,
    blocker: false,
  });
  snapshot(11);
  const payload = {
    releaseId: "89",
    hash: digest(first),
    confirmed: true,
    requestId: randomUUID(),
  };
  await expect(
    methods.startAssessment({ context, payload }),
  ).resolves.toMatchObject({ error: expect.stringMatching(/Refresh/) });
  expect(enqueue).not.toHaveBeenCalled();
  get.mockResolvedValueOnce({
    data: first,
    releaseId: "89",
    createdAt: new Date().toISOString(),
  });
  snapshot(11);
  await expect(authorized("147", "a")).rejects.toThrow(
    "Evidence access changed",
  );
});
test("empty releases cannot enqueue even with a matching hash", async () => {
  snapshot();
  const data = await contextFor("147", "89");
  snapshot();
  const payload = {
    releaseId: "89",
    hash: digest(data),
    confirmed: true,
    requestId: randomUUID(),
  };
  expect(await methods.startAssessment({ context, payload })).toHaveProperty(
    "error",
  );
  expect(enqueue).not.toHaveBeenCalled();
});
test("permission checks distinguish a member, a reviewer and lost browse access", async () => {
  const permissions = (browse: boolean, admin: boolean) =>
    ok({
      permissions: {
        BROWSE_PROJECTS: { havePermission: browse },
        ADMINISTER_PROJECTS: { havePermission: admin },
      },
    });
  requestJira
    .mockResolvedValueOnce(permissions(true, false))
    .mockResolvedValueOnce(permissions(true, false))
    .mockResolvedValueOnce(permissions(true, true))
    .mockResolvedValueOnce(permissions(false, true));
  expect((await access(context)).reviewer).toBe(false);
  await expect(access(context, true)).rejects.toThrow("permission");
  expect((await access(context, true)).reviewer).toBe(true);
  await expect(access(context)).rejects.toThrow("permission");
});
test("paging, incomplete results and rate limits are handled explicitly", async () => {
  requestJira
    .mockResolvedValueOnce(ok(version))
    .mockResolvedValueOnce(
      ok({ issues: [issue(1)], nextPageToken: "page2", isLast: false }),
    )
    .mockResolvedValueOnce(ok({ issues: [issue(2)], isLast: true }));
  expect((await contextFor("147", "89")).issues).toHaveLength(2);
  expect(JSON.parse(requestJira.mock.calls[2][1].body).nextPageToken).toBe(
    "page2",
  );
  snapshot(...Array.from({ length: 13 }, (_, i) => i + 1));
  const limited = await contextFor("147", "89");
  expect(limited.issues).toHaveLength(12);
  expect(limited.missingSources).toContain("Issue limit reached");
  requestJira
    .mockResolvedValueOnce(ok(version))
    .mockResolvedValueOnce({ ok: false, status: 429 });
  await expect(contextFor("147", "89")).rejects.toThrow("Rate limited");
});
