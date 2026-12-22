import { Rehearsal } from "./Rehearsal";
import { Experiments } from "./Experiments";
import { useState, useEffect } from "react";
import Button from "@atlaskit/button/default/button";
import { router } from "@forge/bridge";
import { call } from "./bridge";
type Feedback = {
  id: string;
  claim: string;
  correction: string;
  reviewStatus: string;
  expected: string;
  certainty: string;
  evidenceIds: string[];
  reviewer: string;
};
type Audit = {
  id: string;
  actor: string;
  action: string;
  timestamp: string;
  targetId: string;
};
export type Version = {
  id: string;
  parentId: string | null;
  config: { instructions: string; budget: number; retrievalStrategy: string };
};
export function Lab({
  version,
  reviewer,
  update,
}: {
  version: Version;
  reviewer: boolean;
  update: () => void;
}) {
  const [items, set] = useState<Feedback[]>([]);
  const [events, audit] = useState<Audit[]>([]);
  const [message, say] = useState("Loading corrections…");
  const [revision, increment] = useState(0);
  const [busy, wait] = useState(false);
  async function load() {
    try {
      const result = await call<{ items: Feedback[]; hidden: boolean }>(
        "listFeedback",
      );
      set(result.items);
      say(
        result.hidden
          ? "Some corrections are unavailable. Check Jira access."
          : result.items.length
            ? ""
            : "No reviewed or pending corrections yet.",
      );
      audit((await call<{ items: Audit[] }>("listAudit")).items);
    } catch {
      say("Unable to load corrections. Check project permissions.");
    }
  }
  useEffect(() => {
    if (reviewer) void load();
  }, [reviewer]);
  async function act(name: string, args: Record<string, unknown>) {
    wait(true);
    try {
      await call(name, args);
      update();
      increment((x) => x + 1);
      await load();
    } catch {
      say(
        "Action unavailable. Check permissions, current status, remaining attempts, running experiments and evidence.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      {!reviewer && (
        <>
          {" "}
          <h2>Investigation · {version.id.slice(0, 8)}</h2>
          <p>{version.config.instructions}</p>
          <p>
            Retrieval · {version.config.retrievalStrategy} · Up to{" "}
            {version.config.budget} findings
          </p>
        </>
      )}
      {!reviewer ? (
        <p>
          Project administrators can review corrections and manage versions.
        </p>
      ) : (
        <>
          <Rehearsal />
          <Experiments
            version={version}
            revision={revision}
            busy={busy}
            act={act}
          />
          <h2>Latest corrections</h2>
          <p role="status">{message}</p>
          {items.map((f) => (
            <article className="issue" key={f.id}>
              <strong>{f.claim}</strong>
              <p>
                {f.correction} · Expected risk {f.expected} · {f.certainty}
              </p>
              {f.evidenceIds.map((k) => (
                <Button key={k} onClick={() => router.open("/browse/" + k)}>
                  {k}
                </Button>
              ))}
              <p>
                {f.reviewStatus} {f.reviewer && " · " + f.reviewer}
              </p>
              {f.reviewStatus === "pending" && (
                <>
                  <Button
                    isDisabled={busy}
                    onClick={() =>
                      act("reviewFeedback", { id: f.id, decision: "verified" })
                    }
                  >
                    Verify correction
                  </Button>
                  <Button
                    isDisabled={busy}
                    onClick={() =>
                      act("reviewFeedback", { id: f.id, decision: "rejected" })
                    }
                  >
                    Reject
                  </Button>
                </>
              )}
              {f.reviewStatus === "verified" && (
                <>
                  <p>
                    Gemini receives risk categories, certainty, the objective
                    and prompt configurations, including earlier siblings,
                    rejected instructions and aggregate development errors. The
                    correction text stays in Forge. All candidates share a fresh
                    evaluation of parent {version.id.slice(0, 8)} on synthetic
                    cases with bounded retries.
                  </p>
                  <Button
                    isDisabled={busy}
                    onClick={() =>
                      act("startExperiment", {
                        feedbackId: f.id,
                        parentId: version.id,
                      })
                    }
                  >
                    Run experiment
                  </Button>{" "}
                  <Button
                    appearance="primary"
                    isDisabled={busy}
                    onClick={() =>
                      act("startExperiment", {
                        feedbackId: f.id,
                        parentId: version.id,
                        count: 3,
                      })
                    }
                  >
                    Generate 3 candidates
                  </Button>
                </>
              )}
            </article>
          ))}
          <h2>Audit history</h2>
          {!events.length
            ? "No recent events."
            : events.map((e) => (
                <p key={e.id}>
                  {new Date(e.timestamp).toLocaleString()} · {e.action} ·{" "}
                  {e.targetId.slice(0, 8)} · {e.actor}
                </p>
              ))}
        </>
      )}
    </section>
  );
}
