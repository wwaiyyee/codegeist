import { useEffect, useRef, useState } from "react";
import type { Version } from "./Lab";
import type { Experiment, Plan } from "./Experiments";
import "./lineage.css";

type Branch = {
  id: string;
  version?: Version;
  trial?: Experiment;
  parent?: string;
  children: Branch[];
  depth: number;
  row: number;
};
export function layout(
  active: Version,
  versions: Version[],
  trials: Experiment[],
) {
  const nodes = new Map<string, Branch>();
  function include(v: Version) {
    if (!nodes.has(v.id))
      nodes.set(v.id, {
        id: v.id,
        version: v,
        parent: v.parentId ?? undefined,
        children: [],
        depth: 0,
        row: 0,
      });
  }
  [active, ...versions, ...trials.map((t) => t.baseline)].forEach(include);
  for (const t of trials) {
    const id = t.candidate?.id ?? "trial-" + t.id;
    nodes.set(id, {
      id,
      version: t.candidate,
      trial: t,
      parent: t.baseline.id,
      children: [],
      depth: 0,
      row: 0,
    });
  }
  const roots: Branch[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent && nodes.get(node.parent);
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  let row = 0;
  const ordered: Branch[] = [];
  function place(node: Branch, depth: number) {
    node.depth = depth;
    ordered.push(node);
    node.children.forEach((c) => place(c, depth + 1));
    node.row = node.children.length
      ? (node.children[0].row + node.children[node.children.length - 1].row) / 2
      : row++;
  }
  roots.forEach((r) => place(r, 0));
  return {
    nodes: ordered,
    rows: row,
    columns: 1 + Math.max(0, ...ordered.map((n) => n.depth)),
  };
}

function status(node: Branch, active: string) {
  if (node.id === active) return "active";
  return node.trial?.status ?? "approved";
}
const icons: Record<string, string> = {
  active: "●",
  approved: "✓",
  eligible: "◇",
  running: "◷",
  queued: "○",
  failed: "!",
  rejected: "×",
};
function change(e?: Experiment) {
  const m = e?.metrics.find((m) => m.split === "development");
  if (!m || m.baseline.recall === null || m.candidate.recall === null)
    return "";
  const result = (m.candidate.recall - m.baseline.recall) * 100;
  return (result > 0 ? "+" : "") + Number(result.toFixed(1)) + " pp recall";
}
export function explain(t: Experiment, active: string) {
  if (t.check) return t.check;
  if (t.screeningReason)
    return "Proposal screened out before inference on benchmark cases. The parent is unchanged.";
  const parent = t.baseline.id.slice(0, 8);
  switch (t.status) {
    case "approved":
      return (
        "Passed development and held-out checks. A reviewer approved this prompt." +
        (active === t.candidate?.id
          ? " It is the parent for new experiments."
          : " It is no longer active.")
      );
    case "eligible":
      return active !== t.baseline.id
        ? "Its baseline is no longer active. Run a new trial before approval."
        : "Both checks passed. A project administrator must approve this prompt before it can become the parent.";
    case "failed":
      return "The evaluation stopped without a valid decision. This prompt cannot become a parent.";
    case "rejected":
      return (
        (t.metrics.some((m) => m.split === "development" && m.reasons?.length)
          ? "Development checks failed. Held-out cases were skipped. "
          : "") +
        "This candidate did not replace " +
        parent +
        "."
      );
    case "queued":
      return "Queued for candidate generation. The active parent is unchanged.";
    default:
      return t.candidate
        ? "Comparing both prompts on matching synthetic cases."
        : "Generating a prompt from the verified correction.";
  }
}
export function Lineage({
  active,
  versions,
  trials,
  selected,
  choose,
  plan,
}: {
  active: Version;
  versions: Version[];
  trials: Experiment[];
  selected: string;
  choose: (id: string) => void;
  plan: Plan;
}) {
  const { nodes, rows, columns } = layout(active, versions, trials);
  const [view, toggle] = useState("Tree");
  const stats = view === "Stats";
  const selectedNode =
    nodes.find((n) => (n.trial?.id ?? n.id) === selected) ??
    nodes.find((n) => n.id === active.id);
  const viewport = useRef<HTMLDivElement>(null);
  const x = (n: Branch) => 24 + n.depth * 386;
  const y = (n: Branch) => 36 + n.row * 132;
  const width = columns * 386 - 94,
    height = Math.max(196, rows * 132 + 76);
  useEffect(() => {
    const scroller = viewport.current;
    const target = scroller?.querySelector<HTMLButtonElement>(
      "button[aria-pressed=true]",
    );
    if (scroller && target) {
      scroller.scrollLeft =
        target.offsetLeft - (scroller.clientWidth - target.offsetWidth) / 2;
      scroller.scrollTop =
        target.offsetTop - (scroller.clientHeight - target.offsetHeight) / 2;
    }
  }, [selected, view, columns, rows]);
  const select = (n: Branch) => {
    choose(n.trial?.id ?? n.id);
    toggle("Tree");
  };
  return (
    <>
      <div className="line-head">
        <div role="group" aria-label="Benchmark view" className="segment">
          {["Tree", "Compare", "Stats"].map((name) => (
            <button
              key={name}
              aria-pressed={view === name}
              onClick={() => toggle(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="line-legend">
          {Array.from(new Set(nodes.map((n) => status(n, active.id)))).map(
            (s) => (
              <span key={s} data-state={s}>
                <b aria-hidden="true">{icons[s]}</b>{" "}
                {s === "active" ? "Active parent" : s}
              </span>
            ),
          )}
        </div>
      </div>
      {view === "Compare" ? (
        <Comparison trials={trials} selected={selected} choose={choose} />
      ) : stats ? (
        <>
          {" "}
          <Trends nodes={nodes} select={select} />{" "}
          <div className="scroll">
            <table>
              <caption>
                Recent synthetic evaluations · development scores
              </caption>
              <thead>
                <tr>
                  {[
                    "Candidate",
                    "Parent",
                    "Generation",
                    "Status",
                    "Recall",
                    "Precision",
                    "Tokens",
                    "Runs",
                    "Development change",
                    "Verification",
                  ].map((v) => (
                    <th key={v}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {nodes
                  .filter((n) => n.trial)
                  .map((n) => {
                    const e = n.trial!;
                    const held = e.metrics.find((m) => m.split === "held-out");
                    return (
                      <tr key={n.id}>
                        <td>
                          <button
                            className="line-link"
                            onClick={() => select(n)}
                          >
                            {(e.candidate?.id ?? e.id).slice(0, 8)}
                          </button>
                        </td>
                        <td>{e.baseline.id.slice(0, 8)}</td>
                        <td>{n.depth}</td>
                        <td>{e.status}</td>
                        <td>{measure(e.metrics[0]?.candidate.recall)}</td>
                        <td>{measure(e.metrics[0]?.candidate.precision)}</td>
                        <td>{e.metrics[0]?.candidate.tokens ?? "—"}</td>
                        <td>{e.runs}</td>
                        <td>{change(e) || "Unavailable"}</td>
                        <td>
                          {held
                            ? held.reasons?.length
                              ? "Failed"
                              : "Passed"
                            : "Not evaluated"}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div
          className="line-canvas"
          ref={viewport}
          role="region"
          aria-label="Prompt generations, scroll to explore"
          tabIndex={0}
        >
          <div className="line-map" style={{ width, height }}>
            <svg width={width} height={height} aria-hidden="true">
              {nodes.map((n) =>
                n.children.map((child) => {
                  const a = x(n) + 244,
                    b = x(child),
                    from = y(n) + 54,
                    to = y(child) + 54;
                  return (
                    <g key={child.id} data-state={status(child, active.id)}>
                      <path
                        d={`M ${a} ${from} C ${a + 64} ${from} ${b - 64} ${to} ${b} ${to}`}
                      />
                    </g>
                  );
                }),
              )}
            </svg>
            {nodes.map((n) => {
              const t = n.trial,
                s = status(n, active.id);
              const title =
                n.version?.config.instructions ??
                (s === "failed"
                  ? "Generation failed"
                  : s === "rejected"
                    ? "Duplicate configuration"
                    : t?.focus || "Generating prompt…");
              return (
                <button
                  type="button"
                  key={n.id}
                  className="line-node"
                  style={{ left: x(n), top: y(n) }}
                  data-state={s}
                  aria-pressed={selectedNode === n}
                  onClick={() => select(n)}
                  title={title}
                >
                  <span className="line-marker" aria-hidden="true">
                    {icons[s]}
                  </span>
                  <span className="line-label">
                    {s === "active" ? "Active parent" : s} ·{" "}
                    {(n.version?.id ?? t!.id).slice(0, 8)}
                  </span>
                  <strong>{title}</strong>
                  <small>
                    {t
                      ? change(t) || t.runs + " / " + plan.totalRuns + " runs"
                      : n.parent
                        ? "Approved version"
                        : "Original prompt"}
                  </small>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {!selectedNode?.trial && selectedNode?.version && (
        <div className="line-summary">
          <strong>
            {selectedNode.id === active.id
              ? "Parent for the next experiment"
              : "Earlier approved prompt"}
          </strong>
          <p>{selectedNode.version.config.instructions}</p>
          <small>
            {selectedNode.parent
              ? "Approved configuration"
              : "Original investigation configuration"}{" "}
            · {selectedNode.children.length} visible branches
          </small>
        </div>
      )}
    </>
  );
}

export function Decision({
  trial: e,
  active,
  plan,
}: {
  trial: Experiment;
  active: string;
  plan: Plan;
}) {
  const dev = e.metrics.find((m) => m.split === "development"),
    held = e.metrics.find((m) => m.split === "held-out");
  const running = ["running", "queued"].includes(e.status);
  const step = (result: typeof dev, completed: number, count: number) => {
    if (result) return result.reasons?.length ? "Failed" : "Passed";
    if (completed > 0) return completed + " / " + count + " runs";
    return running ? "Pending" : "Not run";
  };
  const target =
    dev && dev.baseline.recall !== null
      ? dev.baseline.recall + plan.recallGain
      : null;
  return (
    <>
      <div className="line-steps" aria-label="Evaluation stages">
        <div
          data-state={e.candidate ? "approved" : running ? "running" : "failed"}
        >
          Prompt<small>{e.candidate ? "Generated" : e.status}</small>
        </div>
        <div
          data-state={
            dev
              ? dev.reasons?.length
                ? "rejected"
                : "approved"
              : running
                ? "running"
                : ""
          }
        >
          Development
          <small>
            {step(
              dev,
              Math.min(e.runs, plan.development * 2),
              plan.development * 2,
            )}
          </small>
        </div>
        <div
          data-state={
            held ? (held.reasons?.length ? "rejected" : "approved") : undefined
          }
        >
          Held-out verification
          <small>
            {step(
              held,
              Math.max(0, e.runs - plan.development * 2),
              plan.heldOut * 2,
            )}
          </small>
        </div>
        <div data-state={e.status}>
          Parent selection
          <small>
            {e.status === "approved"
              ? "Approved"
              : e.status === "eligible"
                ? "Needs approval"
                : running
                  ? "Pending"
                  : "Not selected"}
          </small>
        </div>
      </div>
      {running && (
        <progress
          aria-label="Benchmark runs"
          max={plan.totalRuns}
          value={e.runs}
        />
      )}
      <div className="line-summary" role="status">
        <strong>{explain(e, active)}</strong>
        {e.gateReasons.map((reason) => (
          <p key={reason}>{reason}</p>
        ))}
        {dev && change(e) && (
          <p>
            Development recall changed by {change(e).replace(" recall", "")}{" "}
            against a required gain of{" "}
            {Number((plan.recallGain * 100).toFixed(1))} percentage points.
            {target !== null && target > 1
              ? " The baseline is too high for this target to be reachable."
              : ""}
          </p>
        )}
        <small>
          New experiments start from the active prompt · {active.slice(0, 8)}
        </small>
      </div>
      <details>
        <summary>Selection rules</summary>
        <p>
          Development recall must rise by {plan.recallGain * 100} percentage
          points. Held-out recall must hold steady or improve. Both comparisons
          require no loss of precision or grounding, zero missed critical risks,
          valid citations, comparable models and at most {plan.tokenRatio * 100}
          % of baseline tokens.
        </p>
        <p>
          Missing measures block approval. A reviewer must activate the
          candidate while its baseline is still current. Restoring an approved
          version changes the parent for future trials.
        </p>
      </details>
    </>
  );
}

function measure(value?: number | null) {
  return value == null ? "—" : (value * 100).toFixed(1) + "%";
}
function Comparison({
  trials,
  selected,
  choose,
}: {
  trials: Experiment[];
  selected: string;
  choose: (id: string) => void;
}) {
  const [split, setSplit] = useState("development");
  const current =
    trials.find((t) => t.id === selected) ??
    trials.find((t) => t.baseline.id === selected) ??
    trials[0];
  if (!current) return <p>No candidates to compare yet.</p>;
  const group = (t: Experiment) => t.batch ?? t.id;
  const peers = trials.filter(
    (t) => group(t) === group(current) && t.baseline.id === current.baseline.id,
  );
  const result = (t: Experiment) => t.metrics.find((m) => m.split === split);
  const control = peers.map(result).find(Boolean)?.baseline;
  const cells = (s?: Experiment["metrics"][number]["candidate"]) => (
    <>
      <td>{measure(s?.recall)}</td>
      <td>{measure(s?.precision)}</td>
      <td>{measure(s?.criticalRecall)}</td>
      <td>{measure(s?.grounding)}</td>
      <td>{s?.tokens ?? "—"}</td>
      <td>{s?.ms ?? "—"}</td>
    </>
  );
  return (
    <>
      <div className="line-head">
        <label>
          Batch{" "}
          <select
            value={group(current)}
            onChange={(event) =>
              choose(trials.find((t) => group(t) === event.target.value)!.id)
            }
          >
            {Array.from(new Set(trials.map(group))).map((id) => (
              <option key={id} value={id}>
                {id.slice(0, 8)}
              </option>
            ))}
          </select>
        </label>
        <div className="segment">
          {["development", "held-out"].map((v) => (
            <button
              key={v}
              aria-pressed={split === v}
              onClick={() => setSplit(v)}
            >
              {v === "development" ? "Development" : "Held-out"}
            </button>
          ))}
        </div>
      </div>
      <div className="scroll">
        <table>
          <caption>
            {peers.length} candidate{peers.length === 1 ? "" : "s"} · Select a
            row’s prompt to inspect its decision below. A dash means no score.
          </caption>
          <thead>
            <tr>
              {[
                "Prompt",
                "Focus",
                "Status",
                "Recall",
                "Precision",
                "Critical recall",
                "Grounding",
                "Tokens",
                "Time (ms)",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>Parent {current.baseline.id.slice(0, 8)}</th>
              <td>Baseline</td>
              <td>{control ? "Measured" : "—"}</td>
              {cells(control)}
            </tr>
            {peers.map((t) => (
              <tr key={t.id} className={t.id === selected ? "chosen" : ""}>
                <th>
                  <button
                    className="line-link"
                    aria-pressed={t.id === selected}
                    onClick={() => choose(t.id)}
                  >
                    {(t.candidate?.id ?? t.id).slice(0, 8)}
                  </button>
                </th>
                <td>{t.focus ?? "Individual trial"}</td>
                <td>{t.check ?? t.status}</td>
                {cells(result(t)?.candidate)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Trends({
  nodes,
  select,
}: {
  nodes: Branch[];
  select: (n: Branch) => void;
}) {
  const [metric, setMetric] = useState<"recall" | "precision" | "tokens">(
    "recall",
  );
  const points = nodes
    .flatMap((n) => {
      const dev = n.trial?.metrics.find((m) => m.split === "development");
      if (!dev || n.trial?.check) return [];
      const parent = dev.baseline[metric],
        child = dev.candidate[metric];
      if (parent === null || child === null) return [];
      return [{ n, parent, child }];
    })
    .sort(
      (a, b) =>
        a.n.depth - b.n.depth ||
        String(a.n.trial?.createdAt).localeCompare(
          String(b.n.trial?.createdAt),
        ),
    );
  const max =
    metric === "tokens"
      ? Math.max(1, ...points.flatMap((p) => [p.parent, p.child]))
      : 1;
  const format = (value: number) =>
    metric === "tokens" ? value.toLocaleString() : measure(value);

  return (
    <section className="trend">
      <div className="line-head">
        <strong>Development results by generation</strong>
        <div className="segment">
          {(["recall", "precision", "tokens"] as const).map((m) => (
            <button
              key={m}
              aria-pressed={m === metric}
              onClick={() => setMetric(m)}
            >
              {m[0].toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      </div>
      {points.length ? (
        <p>
          Each bar shows the candidate. The vertical mark shows its parent in
          the same evaluation.
        </p>
      ) : (
        <p>No verified measurements available for this metric.</p>
      )}
      {points.map(({ n, parent, child }) => (
        <button className="trend-row" key={n.id} onClick={() => select(n)}>
          <span>
            G{n.depth} · {n.id.slice(0, 8)}
          </span>
          <span className="track" aria-hidden="true">
            <span style={{ width: (child / max) * 100 + "%" }} />
            <b style={{ left: (parent / max) * 100 + "%" }} />
          </span>
          <span>
            {format(parent)} → {format(child)}
          </span>
        </button>
      ))}
    </section>
  );
}
