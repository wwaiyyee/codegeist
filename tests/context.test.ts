import { test, expect } from "vitest";
import { collect, digest } from "../src/integrations/context";
const version = { id: "2", projectId: 1, name: "test", archived: false };
const item = {
  id: "3",
  key: "TEST-1",
  fields: {
    project: { id: "1" },
    fixVersions: [{ id: "2" }],
    summary: "Check",
    status: { name: "Open", statusCategory: { key: "new" } },
    priority: { name: "Blocker" },
  },
};
const search = async () => ({ issues: [item], isLast: true });
test("rejects wrong project and release", async () => {
  await expect(collect("3", "2", version, search)).rejects.toThrow();
  await expect(
    collect("1", "4", { ...version, id: "4" }, search),
  ).rejects.toThrow();
});
test("binds preview to visible evidence", async () => {
  const s = await collect("1", "2", version, search);
  expect(s.issues[0].blocker).toBe(true);
  expect(s.missingSources.length).toBeGreaterThan(0);
  expect(digest(s)).toBe(digest(await collect("1", "2", version, search)));
  expect(digest(s)).not.toBe(digest({ ...s, issues: [] }));
});
test("empty releases are incomplete", async () => {
  expect(
    (
      await collect("1", "2", version, async () => ({
        issues: [],
        isLast: true,
      }))
    ).missingSources,
  ).toContain("No visible issues");
});
