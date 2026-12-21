import { Lineage, Decision } from "./Lineage";
import { useEffect, useState } from "react";
import Button from "@atlaskit/button/default/button";
import { call } from "./bridge";
import type { Version } from "./Lab";

type Score = {
  cases: number;
  recall: number | null;
  precision: number | null;
  criticalRecall: number | null;
  grounding: number | null;
  ms: number;
  tokens: number;
  missed: number;
};
export type Plan = {
  development: number;
  heldOut: number;
  totalRuns: number;
  datasetVersion: string;
  recallGain: number;
  tokenRatio: number;
};
type Learning = {
  batches: number;
  evaluated: number;
  missed: Record<string, number>;
  extra: Record<string, number>;
  childMisses: Record<string, number>;
  childExtras: Record<string, number>;
  rejected: { instructions: string; reasons: string[] }[];
};
function breakdown(counts: Record<string, number>) {
  return (
    Object.entries(counts)
      .map(([risk, count]) => risk + " × " + count)
      .join(", ") || "None"
  );
}
function Memory({ data, title }: { data: Learning; title: string }) {
  return (
    <details>
      <summary>
        {title} · {data.batches} baseline batches · {data.rejected.length}{" "}
        rejected approaches
      </summary>
      {data.batches || data.rejected.length ? (
        <>
          <p>
            Development only. Each shared parent is counted once per batch. The
            next proposal must address missed parent categories without assuming
            they apply to every issue.
          </p>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Missed risks</th>
                  <th>False positives</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>Parent</th>
                  <td>{breakdown(data.missed)}</td>
                  <td>{breakdown(data.extra)}</td>
                </tr>
                <tr>
                  <th>{data.evaluated} candidates</th>
                  <td>{breakdown(data.childMisses)}</td>
                  <td>{breakdown(data.childExtras)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {data.rejected.map((r, i) => (
            <p key={i}>
              {r.instructions}
              <br />
              <strong>{r.reasons.join(" · ")}</strong>
            </p>
          ))}
        </>
      ) : (
        <p>No comparable completed development runs for this parent yet.</p>
      )}
    </details>
  );
}
export type Experiment = {
  screeningReason?: string;
  learning?: Learning;
  batch?: string;
  focus?: string;
  check?: string | null;
  id: string;
  status: string;
  actor: string;
  createdAt: string;
  updatedAt: string;
  baseline: Version;
  candidate?: Version;
  hypothesis?: string;
  runs: number;
  metrics: {
    split: string;
    reasons?: string[];
    baseline: Score;
    candidate: Score;
  }[];
  gateReasons: string[];
};
const pct = (x: number | null) =>
  x === null ? "N/A" : (100 * x).toFixed(1) + "%";
export function Experiments({
  version,
  act,
  busy,
  revision,
}: {
  version: Version;
  act: (action: string, args: Record<string, unknown>) => Promise<void>;
  busy: boolean;
  revision: number;
}) {
  const [choice, select] = useState("");
  const [usage, setUsage] = useState("");
  const [memory, remember] = useState<Learning>();
  const [plan, setPlan] = useState<Plan>();
  const [rows, set] = useState<Experiment[]>();
  const [versions, save] = useState<Version[]>([]);
  const [error, fail] = useState(false);
  const [reason, change] = useState("");
  const [refresh, reload] = useState(0);
  const [raw, inspect] = useState("");
  useEffect(() => {
    let live = true,
      timer: number;
    async function load() {
      try {
        const [a, b] = await Promise.all([
          call<{
            items: Experiment[];
            plan: Plan;
            learning?: Learning;
            attempts: number;
            limit: number;
          }>("listExperiments"),
          call<{ items: Version[] }>("listVersions"),
        ]);
        if (!live) return;
        remember(a.learning);
        set(a.items);
        setUsage(
          a.attempts +
            " / " +
            a.limit +
            " model attempts used across this installation, including retries",
        );
        setPlan(a.plan);
        save(b.items);
        fail(false);
        if (
          a.items.some(
            (e) =>
              ["queued", "running"].includes(e.status) &&
              Date.now() - Date.parse(e.updatedAt) < 900000,
          )
        )
          timer = window.setTimeout(load, 8000);
      } catch {
        if (live) fail(true);
      }
    }
    void load();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [revision, refresh, version.id]);
  const selected = choice || rows?.[0]?.id || version.id;
  useEffect(() => {
    select("");
    inspect("");
  }, [revision]);
  return (
    <div className="evolution">
      <div className="line-head">
        <h2>Prompt evolution</h2>
        <Button onClick={() => reload(refresh + 1)}>Refresh experiments</Button>
      </div>
      {error ? (
        <p role="alert">Experiment history unavailable.</p>
      ) : !rows || !plan ? (
        <p>Loading prompt history…</p>
      ) : (
        <>
          <small>
            Synthetic benchmarks · {plan.datasetVersion} · {plan.development}{" "}
            development cases · {plan.heldOut} held-out cases
          </small>
          <p>
            <small>{usage}</small>
          </p>
          {memory && <Memory data={memory} title="Development memory" />}
          <Lineage
            active={version}
            versions={versions}
            trials={rows}
            plan={plan}
            selected={selected}
            choose={(id) => {
              select(id);
              inspect("");
            }}
          />
          {!rows.length && (
            <p>No experiments yet. Verify a correction below to begin.</p>
          )}
          {rows
            .filter((e) => e.id === selected)
            .map((e) => {
              const args = {
                experimentId: e.id,
                expectedActiveVersionId: version.id,
              };
              const stale = e.baseline.id !== version.id;
              return (
                <article className="issue" key={e.id}>
                  <strong>
                    {e.status} · {e.runs} of {plan?.totalRuns} possible runs
                  </strong>
                  <p>
                    {new Date(e.createdAt).toLocaleString()} · {e.actor}
                  </p>
                  {e.batch && (
                    <p>
                      Batch {e.batch.slice(0, 8)} · {e.focus}
                    </p>
                  )}
                  {e.learning && (
                    <Memory
                      data={e.learning}
                      title="Evidence used for this proposal"
                    />
                  )}
                  <Decision trial={e} active={version.id} plan={plan} />
                  {e.hypothesis && (
                    <p>
                      <strong>Hypothesis</strong> · {e.hypothesis}
                    </p>
                  )}
                  {e.candidate && (
                    <div className="scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Version</th>
                            <th>Instructions</th>
                            <th>Retrieval</th>
                            <th>Finding limit</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[e.baseline, e.candidate].map((v) => (
                            <tr key={v.id}>
                              <td>
                                {v.id === e.baseline.id
                                  ? "Parent"
                                  : "Candidate"}{" "}
                                · {v.id.slice(0, 8)}
                              </td>
                              <td>{v.config.instructions}</td>
                              <td>{v.config.retrievalStrategy}</td>
                              <td>{v.config.budget}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {e.metrics.map((m) => (
                    <div key={m.split} className="scroll">
                      <table>
                        <caption>
                          {m.split} · {m.baseline.cases} cases
                        </caption>
                        <thead>
                          <tr>
                            {[
                              "Configuration",
                              "Recall",
                              "Precision",
                              "Critical recall",
                              "Grounding",
                              "Missed critical",
                              "Tokens",
                              "Time (ms)",
                            ].map((h) => (
                              <th key={h}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {(["baseline", "candidate"] as const).map((side) => {
                            const s = m[side];
                            return (
                              <tr key={side}>
                                <th>{side}</th>
                                <td>{pct(s.recall)}</td>
                                <td>{pct(s.precision)}</td>
                                <td>{pct(s.criticalRecall)}</td>
                                <td>{pct(s.grounding)}</td>
                                <td>{s.missed}</td>
                                <td>{s.tokens}</td>
                                <td>{s.ms}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ))}

                  {e.status === "eligible" && (
                    <>
                      {stale && <p>Baseline changed. Run a new experiment.</p>}
                      <Button
                        appearance="primary"
                        isDisabled={busy || stale || !!e.check}
                        onClick={() => act("approveCandidate", args)}
                      >
                        Approve and activate as parent
                      </Button>
                      <Button
                        isDisabled={busy}
                        onClick={() => act("rejectCandidate", args)}
                      >
                        Reject candidate
                      </Button>
                    </>
                  )}
                  <Button
                    onClick={async () => {
                      try {
                        inspect(
                          JSON.stringify(
                            (
                              await call<{ rawRuns: unknown[] }>(
                                "getExperiment",
                                {
                                  id: e.id,
                                },
                              )
                            ).rawRuns,
                            null,
                            2,
                          ),
                        );
                      } catch {
                        fail(true);
                      }
                    }}
                  >
                    Inspect synthetic runs
                  </Button>
                </article>
              );
            })}
        </>
      )}
      {raw && (
        <>
          <Button onClick={() => inspect("")}>Close raw results</Button>
          <pre>{raw}</pre>
        </>
      )}
      <h2>Approved versions</h2>
      {versions.length > 1 && (
        <label>
          Reason for rollback
          <textarea
            maxLength={300}
            value={reason}
            onChange={(e) => change(e.target.value)}
          />
        </label>
      )}
      {versions.map((v) => (
        <article className="issue" key={v.id}>
          <strong>
            {v.id.slice(0, 8)} ·{" "}
            {v.parentId ? "From " + v.parentId.slice(0, 8) : "Original"}
          </strong>
          <p>{v.config.instructions}</p>
          {v.id === version.id ? (
            "Active"
          ) : (
            <Button
              isDisabled={busy || !reason.trim()}
              onClick={() =>
                act("rollback", {
                  versionId: v.id,
                  expectedActiveVersionId: version.id,
                  reason,
                })
              }
            >
              Restore this version
            </Button>
          )}
        </article>
      ))}
    </div>
  );
}
