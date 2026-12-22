import { expiry, retained } from "../storage/retention";
import { advance } from "../evolution/engine";
import { Queue, AsyncEvent } from "@forge/events";
import { kvs } from "@forge/kvs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Assessment, id, roles, uuid } from "../contracts";
import { key, now, read } from "../storage/store";
import { decide, ground } from "../policies/release";
import { runRole } from "./inference";

const job = z.strictObject({
  project: id,
  type: z.enum(["assessment", "experiment"]),
  id: uuid,
  step: z.number().int().min(0).max(24),
});
const queue = new Queue({ key: "genesis-work" });
export function enqueue(body: z.infer<typeof job>) {
  return queue.push({ body, concurrency: { key: "genesis-model", limit: 1 } });
}
export async function worker(event: AsyncEvent) {
  const task = job.parse(event.body);
  const { project, id, step } = task;
  const k = key(project, task.type, id);
  if (task.type === "experiment")
    return advance(project, id, step, () =>
      enqueue({ ...task, step: step + 1 }),
    );
  const a = await read<Assessment>(k);
  if (
    !retained(a.createdAt) ||
    a.stages.length !== step ||
    !["queued", "running"].includes(a.status)
  )
    return;
  const save = () =>
    kvs.set(k, { ...a, updatedAt: now() }, expiry(a.createdAt));
  try {
    a.status = "running";
    await save();
    const role = roles[step];
    const stage = await runRole(
      role,
      a.data,
      a.version.config,
      a.question,
      a.stages,
    );
    const output = ground(
      stage.output,
      a.data.issues.map((i) => i.id),
    );
    a.stages.push({ ...stage, output, role });
    a.findings.push(
      ...output.findings.map((f) => ({ ...f, id: randomUUID() })),
    );
    if (step === roles.length - 1) {
      Object.assign(a, decide(a.data, a.stages), { status: "complete" });
    }
    await save();
    if (a.status === "running") await enqueue({ ...task, step: step + 1 });
  } catch {
    a.status = "failed";
    a.reason =
      "Assessment stopped. Check model access, response format and test limits.";
    await save();
  }
}
