import { Report } from "./Report";
import { useEffect, useState } from "react";
import { router } from "@forge/bridge";
import Button from "@atlaskit/button/default/button";

import { call } from "./bridge";
type Issue = {
  id: string;
  status: string;
  url: string;
  excerpt: string;
  blocker: boolean;
  done: boolean;
  links: string[];
};
export type PreviewData = {
  hash: string;
  limits: { issues: number; excerpt: number };
  data: {
    name: string;
    issues: Issue[];
    missingSources: string[];
    retrievedAt: string;
  };
};
export function Preview({ releaseId }: { releaseId: string }) {
  const [question, ask] = useState("");
  const [confirmed, confirm] = useState(false);
  const [job, open] = useState("");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  async function start(hash: string) {
    wait(true);
    fail("");
    confirm(false);
    try {
      const r = await call<{ id: string } | { error: string }>(
        "startAssessment",
        {
          releaseId,
          question,
          hash,
          confirmed: true,
          requestId: crypto.randomUUID(),
        },
      );
      if ("error" in r) {
        fail(r.error);
        refresh(retry + 1);
      } else open(r.id);
    } catch {
      fail("Could not start assessment. Check history before retrying.");
    } finally {
      wait(false);
    }
  }
  const [result, set] = useState<PreviewData | { error: string }>();
  const [retry, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    set(undefined);
    call<PreviewData | { error: string }>("previewRelease", { releaseId })
      .then((r) => {
        if (active) set(r);
      })
      .catch(() => {
        if (active) set({ error: "Could not load the release." });
      });
    return () => {
      active = false;
    };
  }, [releaseId, retry]);
  if (!result) return <p role="status">Checking visible issues…</p>;
  if ("error" in result)
    return (
      <p role="alert">
        {result.error} <Button onClick={() => refresh(retry + 1)}>Retry</Button>
      </p>
    );
  const { issues, missingSources, retrievedAt } = result.data;
  return (
    <article>
      <p>
        {issues.filter((i) => i.done).length} of {issues.length} visible issues
        complete · {issues.filter((i) => i.blocker && !i.done).length} open
        blockers
      </p>
      <small>
        Retrieved {new Date(retrievedAt).toLocaleString()} · Up to{" "}
        {result.limits.issues} issues and
        {result.limits.excerpt} characters per excerpt
      </small>
      {missingSources.map((m) => (
        <p key={m}>{m}</p>
      ))}
      {issues.map((i) => (
        <div className="issue" key={i.id}>
          <Button onClick={() => router.open(i.url)}>{i.id}</Button> {i.status}{" "}
          {i.blocker && " · Blocker"}
          <p>{i.excerpt}</p>
          {i.links.length > 0 && <small>Linked to {i.links.join(", ")}</small>}
        </div>
      ))}
      {issues.length > 0 && (
        <fieldset disabled={busy}>
          <legend>Assessment</legend>
          <label htmlFor="question">Optional concern</label>
          <textarea
            id="question"
            maxLength={300}
            value={question}
            onChange={(e) => {
              ask(e.target.value);
              confirm(false);
            }}
          />
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => confirm(e.target.checked)}
            />{" "}
            Send this release name, visible issue keys, excerpts, status,
            blocker flags, links, missing context and question to Google Gemini
            for this assessment. Google may use free-tier inputs for product
            improvement. Exclude sensitive information.
          </label>
          <Button
            appearance="primary"
            isDisabled={!confirmed || busy}
            onClick={() => start(result.hash)}
          >
            {busy ? "Starting…" : job ? "Reassess" : "Analyze release"}
          </Button>
        </fieldset>
      )}
      {error && <p role="alert">{error}</p>}
      {job && <Report key={job} id={job} />}
    </article>
  );
}
