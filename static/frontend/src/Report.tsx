import { useEffect, useState } from "react";
import Button from "@atlaskit/button/default/button";
import { router } from "@forge/bridge";
import { call } from "./bridge";

type Finding = {
  id: string;
  severity: string;
  risk: string;
  claim: string;
  recommendedAction: string;
  evidenceIds: string[];
  uncertainty: boolean;
};
type ReportData = {
  roles: string[];
  id: string;
  actor: string;
  version: { id: string };
  status: string;
  reason?: string;
  policyReasons?: string[];
  recommendation?: string;
  updatedAt: string;
  createdAt: string;
  data: {
    name: string;
    retrievedAt: string;
    issues: { id: string; done: boolean; blocker: boolean }[];
  };
  findings: Finding[];
  stages: {
    role: string;
    ms: number;
    tokens: number | null;
    output: { summary: string; unknowns: string[] };
  }[];
};
export function Report({ id }: { id: string }) {
  const [a, set] = useState<ReportData>();
  const [error, fail] = useState(false);
  const [refresh, retry] = useState(0);
  useEffect(() => {
    let live = true,
      timer: number;
    fail(false);
    async function poll() {
      try {
        const result = await call<ReportData>("getAssessment", { id });
        if (!live) return;
        set(result);
        if (
          ["queued", "running"].includes(result.status) &&
          Date.now() - Date.parse(result.updatedAt) < 180000
        )
          timer = window.setTimeout(poll, 6000);
      } catch {
        if (live) fail(true);
      }
    }
    void poll();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [id, refresh]);
  if (error)
    return (
      <p role="alert">
        Report unavailable. Check evidence permissions.{" "}
        <Button onClick={() => retry(refresh + 1)}>Retry</Button>
      </p>
    );
  if (!a) return <p role="status">Loading report…</p>;
  const stale =
    ["queued", "running"].includes(a.status) &&
    Date.now() - Date.parse(a.updatedAt) >= 180000;
  const issues = a.data.issues;
  const groups = new Map<string, Finding[]>();
  for (const f of a.findings) {
    const key = [f.risk, ...[...f.evidenceIds].sort()].join("/");
    const group = groups.get(key) ?? [];
    group.push(f);
    groups.set(key, group);
  }
  const elapsed = Math.round(
    (Date.parse(a.updatedAt) - Date.parse(a.createdAt)) / 1000,
  );
  const tokens = a.stages.every((s) => s.tokens != null)
    ? a.stages.reduce((n, s) => n + (s.tokens ?? 0), 0)
    : null;
  const cited = new Set(a.findings.flatMap((f) => f.evidenceIds));
  return (
    <article>
      <h2>
        {a.data.name} · {a.recommendation || a.status}
      </h2>
      <small>
        Agent {a.version.id.slice(0, 8)} · Evidence{" "}
        {new Date(a.data.retrievedAt).toLocaleString()}
      </small>
      <p role="status">
        {a.stages.length}/{a.roles.length} reviews complete ·{" "}
        {a.reason ||
          (stale ? "Delayed. Refresh this report or start a new review." : "")}
      </p>
      {stale && (
        <Button onClick={() => retry(refresh + 1)}>Refresh report</Button>
      )}
      <p>
        {issues.filter((i) => i.done).length}/{issues.length} done ·{" "}
        {issues.filter((i) => i.blocker && !i.done).length} open blockers ·{" "}
        {cited.size}/{issues.length} issues cited
      </p>
      <p>{a.stages.find((s) => s.role === "Decision")?.output.summary}</p>
      {a.policyReasons?.map((reason) => (
        <p key={reason}>{reason}</p>
      ))}
      {a.recommendation && (
        <p>
          {elapsed}s elapsed · {tokens ?? "Unknown"} tokens
        </p>
      )}
      {a.recommendation && (
        <p>Demo policy only. A human must decide whether to release.</p>
      )}
      {a.findings.length > 0 && (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Severity</th>
                <th>Finding</th>
                <th>Evidence</th>
                <th>Recommendation</th>
              </tr>
            </thead>
            <tbody>
              {Array.from(groups.values()).map(([f, ...related]) => (
                <tr key={f.id}>
                  <td>{f.severity}</td>
                  <td>
                    {f.claim} {f.uncertainty && "(uncertain)"}
                    {related.length > 0 && (
                      <details>
                        <summary>{related.length} related observations</summary>
                        {related.map((other) => (
                          <p key={other.id}>
                            <strong>{other.severity}</strong> · {other.claim}{" "}
                            {other.uncertainty && "(uncertain)"}{" "}
                            {other.recommendedAction}
                          </p>
                        ))}
                      </details>
                    )}
                  </td>
                  <td>
                    {f.evidenceIds.map((k) => (
                      <Button
                        key={k}
                        onClick={() => router.open("/browse/" + k)}
                      >
                        {k}
                      </Button>
                    ))}
                  </td>
                  <td>{f.recommendedAction}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {a.stages.map((s) => (
        <details key={s.role}>
          <summary>
            {s.role}
            {s.role === "Scenario" ? " · hypotheses" : ""} · {s.ms} ms ·{" "}
            {s.tokens ?? "Unknown"} tokens
          </summary>
          <p>{s.output.summary}</p>
          {s.output.unknowns.map((u) => (
            <p key={u}>Uncertainty · {u}</p>
          ))}
        </details>
      ))}
      {a.status === "complete" && a.findings.length > 0 && <Correction a={a} />}
    </article>
  );
}

export function History() {
  const [rows, set] =
    useState<
      {
        id: string;
        createdAt: string;
        versionId: string;
        actor: string;
        status: string;
      }[]
    >();
  const [id, open] = useState("");
  const [error, fail] = useState(false);
  useEffect(() => {
    call<{ items: NonNullable<typeof rows> }>("listAssessments")
      .then((r) => set(r.items))
      .catch(() => fail(true));
  }, []);
  return (
    <section>
      <h2>Recent assessments</h2>
      {error
        ? "History unavailable."
        : !rows
          ? "Loading…"
          : !rows.length
            ? "No recent assessments for your account."
            : rows.map((row) => (
                <p key={row.id}>
                  <Button onClick={() => open(row.id)}>
                    {new Date(row.createdAt).toLocaleString()} · Agent{" "}
                    {row.versionId.slice(0, 8)} · {row.status}
                  </Button>
                </p>
              ))}
      {id && <Report key={id} id={id} />}
    </section>
  );
}

function Correction({ a }: { a: ReportData }) {
  const [message, say] = useState("");
  return (
    <details>
      <summary>Provide correction</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          say("Saving…");
          try {
            await call("submitFeedback", {
              assessmentId: a.id,
              findingId: data.get("finding"),
              expected: data.get("expected"),
              certainty: data.get("certainty"),
              correction: data.get("correction"),
              evidenceIds: [data.get("evidence")],
            });
            form.reset();
            say("Saved for project administrator review.");
          } catch {
            say("Correction could not be saved. Check access and fields.");
          }
        }}
      >
        <label>
          Finding
          <select name="finding" required>
            {a.findings.map((f) => (
              <option key={f.id} value={f.id}>
                {f.risk} · {f.claim} {f.uncertainty && "(uncertain)"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Corrected fact
          <textarea name="correction" maxLength={300} required />
        </label>
        <label>
          Evidence
          <select name="evidence">
            {a.data.issues.map((i) => (
              <option key={i.id}>{i.id}</option>
            ))}
          </select>
        </label>
        <label>
          Evidence certainty
          <select name="certainty">
            <option value="unchanged">No change</option>
            <option value="confirmed">Confirmed by evidence</option>
            <option value="uncertain">Uncertain</option>
          </select>
        </label>
        <label>
          Correct risk category
          <select name="expected">
            {[
              "none",
              "rollback",
              "dependency",
              "blocker",
              "testing",
              "context",
              "other",
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <Button type="submit" isDisabled={message === "Saving…"}>
          Submit for review
        </Button>
        <p role="status">{message}</p>
      </form>
    </details>
  );
}
