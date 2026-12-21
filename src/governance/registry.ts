import Resolver from "@forge/resolver";
import { kvs } from "@forge/kvs";
import { z } from "zod";
import { uuid, Version, short } from "../contracts";
import { key, read, locked, recent, historyKey } from "../storage/store";
import { access } from "./access";
import { audit } from "./feedback";
import { Experiment } from "../evolution/engine";
import { ensureCurrent, eligible } from "./rules";

export function registry(r: Resolver) {
  r.define("listVersions", async ({ context }) => {
    const { p } = await access(context, true);
    const items = await recent<Version>(key(p, "approved"));
    const root = items.find(
      (v) => v.parentId && !items.some((i) => i.id === v.parentId),
    );
    if (root?.parentId)
      items.push(await read<Version>(key(p, "version", root.parentId)));
    return { items };
  });
  for (const action of [
    "approveCandidate",
    "rejectCandidate",
    "rollback",
  ] as const) {
    r.define(action, async ({ context, payload }) => {
      const { p, actor, reviewer } = await access(context, true);
      return locked(key(p, "govern"), async () => {
        const pointer = key(p, "active");
        const current = await read<Version>(pointer);
        const tx = kvs.transact();
        let next = current,
          target: string,
          reason = "";
        if (action === "rollback") {
          const input = z
            .strictObject({
              expectedActiveVersionId: uuid,
              versionId: uuid,
              reason: short,
            })
            .parse(payload);
          ensureCurrent(reviewer, current.id, input.expectedActiveVersionId);
          target = input.versionId;
          if (target === current.id) throw Error("Already active");
          next = await read<Version>(key(p, "version", target));
          reason = input.reason;
          tx.set(pointer, next);
        } else {
          const input = z
            .strictObject({ experimentId: uuid, expectedActiveVersionId: uuid })
            .parse(payload);
          ensureCurrent(reviewer, current.id, input.expectedActiveVersionId);
          target = input.experimentId;
          const k = key(p, "experiment", target);
          const e = await read<Experiment>(k);
          if (e.status !== "eligible") throw Error("Not awaiting review");
          if (action === "approveCandidate") {
            next = eligible(e, current.id);
            tx.set(pointer, next)
              .set(key(p, "version", next.id), next)
              .set(historyKey(p, "approved", next.id), next)
              .set(k, { ...e, status: "approved" });
          } else
            tx.set(k, {
              ...e,
              status: "rejected",
              gateReasons: ["Rejected by reviewer"],
            });
        }
        const event = audit(p, actor, action, target, current.id, next.id);
        await tx.set(event.k, { ...event.value, reason }).execute();
        return { id: next.id };
      });
    });
  }
}
