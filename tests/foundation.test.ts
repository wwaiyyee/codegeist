import { expect, test, vi } from "vitest";
import { identity, releases } from "../src/integrations/releases";
import { probe } from "../src/integrations/gemini";

const generate = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: generate };
  },
}));
const version = { id: "1", name: "Alpha", released: false, archived: false };

test("requires signed-in project context", () => {
  expect(identity.safeParse({ accountId: "a", projectId: "1" }).success).toBe(
    false,
  );
});
test("counts archived rows for pagination and strips other fields", async () => {
  const page = await releases(async (offset) =>
    offset === 1
      ? { values: [{ ...version, description: "private" }], isLast: true }
      : { values: [{ ...version, archived: true }], isLast: false },
  );
  expect(page).toEqual({ items: [version], truncated: false });
});
test("distinguishes empty and truncated results", async () => {
  for (const isLast of [true, false]) {
    expect(await releases(async () => ({ values: [], isLast }))).toEqual({
      items: [],
      truncated: !isLast,
    });
  }
});
test("does not return partial data on access failure", async () => {
  await expect(
    releases(async (start) => {
      if (start) throw Error("403");
      return { values: [version], isLast: false };
    }),
  ).rejects.toThrow("403");
});
test("rejects incorrect structured output", async () => {
  generate.mockResolvedValueOnce({ text: '{"total":99}' });
  await expect(probe("test", async () => {})).rejects.toThrow(
    "Inference unavailable",
  );
});
test("limits transient failures to two retries", async () => {
  generate.mockReset().mockRejectedValue({ status: 429 });
  await expect(probe("test", async () => {})).rejects.toThrow(
    "Inference unavailable",
  );
  expect(generate).toHaveBeenCalledTimes(3);
});

test("no inference probe is sent if budget reservation fails", async () => {
  generate.mockReset();
  await expect(
    probe("test", async () => {
      throw Error("budget");
    }),
  ).rejects.toThrow("budget");
  expect(generate).not.toHaveBeenCalled();
});
