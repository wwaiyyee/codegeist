import { test, expect, vi } from "vitest";
import { access } from "../src/governance/access";
const requestJira = vi.hoisted(() => vi.fn());
vi.mock("@forge/api", () => ({
  default: { asUser: () => ({ requestJira }) },
  route: String.raw,
}));

test("permission checks follow the current Jira user and project after access changes", async () => {
  function permissions(browse: boolean, admin: boolean) {
    requestJira.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        permissions: {
          BROWSE_PROJECTS: { havePermission: browse },
          ADMINISTER_PROJECTS: { havePermission: admin },
        },
      }),
    });
  }
  const admin = { accountId: "admin", extension: { project: { id: "1" } } };
  const member = { ...admin, accountId: "member" };
  permissions(true, true);
  expect(await access(admin, true)).toEqual({ actor: "admin", reviewer: true, p: "1" });
  permissions(true, false);
  expect(await access(member)).toEqual({ actor: "member", reviewer: false, p: "1" });
  permissions(true, false);
  await expect(access(member, true)).rejects.toThrow("Project permission required");
  permissions(false, true);
  await expect(access(admin)).rejects.toThrow("Project permission required");
  permissions(false, false);
  await expect(access({ ...member, extension: { project: { id: "2" } } })).rejects.toThrow();
  expect(requestJira.mock.calls.at(-1)?.[0]).toContain("projectId=2&");
});
