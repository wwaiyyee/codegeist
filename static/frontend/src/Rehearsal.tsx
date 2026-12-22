import { useState } from "react";
import Button from "@atlaskit/button/default/button";

// Independent teaching examples. Never import the production benchmark here.
type Example = [string, boolean];
const training: Example[] = [
  ["Checkout blocked", true],
  ["Build blocked", true],
  ["Tests pending", true],
  ["Tests not run", true],
  ["Rollback missing", true],
  ["Owner unknown", true],
  ["Tests passed", false],
  ["Rollback verified", false],
];
const check: Example[] = [
  ["Deployment blocked", true],
  ["Mobile tests pending", true],
  ["Database rollback missing", true],
  ["Service owner unknown", true],
  ["Smoke tests passed", false],
  ["Owner assigned", false],
];
const detectors = [
  { name: "Explicit blockers", pattern: /blocked/i },
  { name: "Unfinished tests", pattern: /tests (pending|not run)/i },
  { name: "Missing recovery", pattern: /rollback missing/i },
  { name: "Unknown ownership", pattern: /owner unknown/i },
  { name: "Any test mention", pattern: /tests/i },
];
function score(ids: number[], rows: Example[]) {
  const matches = rows.filter(([text]) =>
    ids.some((i) => detectors[i].pattern.test(text)),
  );
  const hits = matches.filter(([, risk]) => risk).length;
  return {
    recall: hits / rows.filter(([, risk]) => risk).length,
    precision: hits / matches.length,
  };
}
const pct = (x: number) => Math.round(x * 1000) / 10 + "%";
export function compare(ids: number[]) {
  const base = score(ids, training);
  return detectors
    .flatMap(({ name, pattern }, i) => {
      const missed = training.filter(
        ([text, risk]) =>
          risk &&
          pattern.test(text) &&
          !ids.some((j) => detectors[j].pattern.test(text)),
      );
      if (ids.includes(i) || !missed.length) return [];
      const next = [...ids, i],
        dev = score(next, training);
      const failed =
        dev.precision < base.precision
          ? "Precision fell"
          : dev.recall - base.recall < 0.1
            ? "Recall gain below 10 pp"
            : "";
      const verify = failed ? null : score(next, check),
        prior = verify && score(ids, check);
      const reason =
        failed ||
        (verify &&
        prior &&
        (verify.precision < prior.precision || verify.recall < prior.recall)
          ? "Verification regression"
          : "");
      return [
        { name, next, dev, verify, reason, missed: missed.map(([t]) => t) },
      ];
    })
    .sort(
      (a, b) =>
        Number(!!a.reason) - Number(!!b.reason) ||
        b.dev.recall - a.dev.recall ||
        b.dev.precision - a.dev.precision,
    );
}
export function Rehearsal() {
  const [path, setPath] = useState([0]);
  const [log, setLog] = useState<string[]>([]);
  const base = score(path, training),
    choices = compare(path);
  function change(next: number[], action: string) {
    setLog([
      ...log,
      action + " · " + next.map((i) => detectors[i].name).join(" → "),
    ]);
    setPath(next);
  }
  return (
    <details>
      <summary>Synthetic rehearsal · parent selection and rollback</summary>
      <p>
        Local rules only. No Gemini, Jira writes or changes to live prompts.
        Leaving the lab clears this session. These examples use separate data
        and illustrate recall and precision only.
      </p>
      <h3>Demo generation {path.length - 1}</h3>
      <p>{path.map((i) => detectors[i].name).join(" → ")}</p>
      <p>
        Parent recall {pct(base.recall)} · Precision {pct(base.precision)}
      </p>
      <p>
        Require a 10 percentage point recall gain with no precision loss, then
        no regression on separate verification examples. Rank passing rules by
        development recall, then precision. Ties retain rule order.
      </p>
      {choices.map(({ name, next, dev, verify, reason, missed }, i) => (
        <article className="issue" key={name}>
          <strong>
            ↳ {name} {!i && !reason ? "· Recommended" : ""}
          </strong>
          <p>Missed by parent · {missed.join(", ")}</p>
          <p>
            Development · {pct(dev.recall)} recall · {pct(dev.precision)}{" "}
            precision
          </p>
          <p>
            Verification ·{" "}
            {verify
              ? pct(verify.recall) +
                " recall · " +
                pct(verify.precision) +
                " precision"
              : "Skipped"}
          </p>
          {reason ? (
            <strong>Rejected · {reason}</strong>
          ) : (
            <Button onClick={() => change(next, "Approved")}>
              Approve demo parent · {name}
            </Button>
          )}
        </article>
      ))}
      {!choices.length && (
        <p>No remaining rules cover a missed development risk.</p>
      )}
      {path.length > 1 && (
        <Button onClick={() => change(path.slice(0, -1), "Rolled back")}>
          Roll back demo parent
        </Button>
      )}
      <ol aria-label="Demo history">
        {log.map((entry, i) => (
          <li key={i}>{entry}</li>
        ))}
      </ol>
    </details>
  );
}
