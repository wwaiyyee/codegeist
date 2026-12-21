import { z } from "zod";

export const identity = z.object({
  accountId: z.string().min(1),
  extension: z.object({ project: z.object({ id: z.string().regex(/^\d+$/) }) }),
});
const release = z.object({
  id: z.string().regex(/^\d+$/),
  name: z.string().min(1).max(255),
  released: z.boolean(),
  archived: z.boolean(),
  releaseDate: z.string().max(30).optional(),
});
const page = z.object({
  values: z.array(release).max(50),
  isLast: z.boolean(),
});
export async function releases(load: (offset: number) => Promise<unknown>) {
  const items: z.infer<typeof release>[] = [];
  let offset = 0;
  for (let i = 0; i < 5; i++) {
    const { values, isLast } = page.parse(await load(offset));
    items.push(...values.filter((v) => !v.archived));
    if (isLast) return { items, truncated: false };
    if (!values.length) break;
    offset += values.length;
  }
  return { items, truncated: true };
}
