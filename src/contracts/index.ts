import { z } from 'zod';
export const id = z.string().regex(/^\d{1,20}$/);
export const uuid = z.uuid();
export const short = z.string().trim().min(1).max(300);
export const evidence = z.object({
  id: z.string().regex(/^[A-Z][A-Z0-9_]*-\d+$/), sourceType:z.literal('jira'),
  sourceId:id, url:z.string().startsWith('/browse/'), excerpt:z.string().max(360),
  retrievedAt:z.iso.datetime(), status:short, done:z.boolean(), blocker:z.boolean(),
  links:z.array(z.string().max(70)).max(4)
});
export const snapshot = z.object({
  projectId:id, releaseId:id, name:short, snapshotId:uuid, retrievedAt:z.iso.datetime(),
  issues:z.array(evidence).max(12), missingSources:z.array(short).max(20)
});
export type Snapshot = z.infer<typeof snapshot>;
export const request = z.strictObject({releaseId:id, question:z.string().trim().max(300).default('')});
