import { Lab, Version } from "./Lab";
import { call } from "./bridge";
import { History } from "./Report";
import { Preview } from "./Preview";
import { useEffect, useState } from "react";
import { invoke } from "@forge/bridge";
import Button from "@atlaskit/button/default/button";

type Release = {
  id: string;
  name: string;
  released: boolean;
  releaseDate?: string;
};
type Page = { items: Release[]; truncated: boolean } | { error: string };
type Check = { model: string; tokens: number | null } | { error: string };

export default function App() {
  const [registry, save] = useState<{ version: Version; reviewer: boolean }>();
  const update = () => {
    void call<{ version: Version; reviewer: boolean }>("getActiveVersion")
      .then(save)
      .catch(() => save(undefined));
  };
  useEffect(update, []);
  const [tab, select] = useState("Release intelligence");
  const [page, setPage] = useState<Page>();
  const [id, choose] = useState("");
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState("");
  async function refresh() {
    setPage(undefined);
    choose("");
    try {
      const data = await invoke<Page>("listReleases");
      setPage("body" in data ? data.body : data);
    } catch {
      setPage({
        error: "Could not connect to Jira. Check app access and try again.",
      });
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  async function check() {
    setChecking(true);
    try {
      const data = await invoke<Check>("checkInference");
      const result = "body" in data ? data.body : data;
      setMessage(
        "error" in result
          ? result.error
          : "Structured response verified · " +
              result.model +
              (result.tokens == null ? "" : " · " + result.tokens + " tokens"),
      );
    } catch {
      setMessage("Unable to verify the connection. Check app permissions.");
    } finally {
      setChecking(false);
    }
  }
  const selected =
    page && "items" in page && page.items.find((item) => item.id === id);
  return (
    <main>
      <header>
        <h1>Genesis</h1>
        <small>
          Active agent · {registry?.version.id.slice(0, 8) || "Unavailable"}
        </small>
        {tab === "Release intelligence" && (
          <Button onClick={refresh} isDisabled={!page}>
            Refresh releases
          </Button>
        )}
      </header>
      <nav aria-label="Genesis views">
        {["Release intelligence", "Evolution lab", "History"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => select(t)}>
            {t}
          </button>
        ))}
      </nav>
      {tab === "Evolution lab" ? (
        registry ? (
          <Lab {...registry} update={update} />
        ) : (
          <Button onClick={update}>Retry registry</Button>
        )
      ) : tab === "History" ? (
        <History />
      ) : (
        <>
          <section aria-live="polite">
            {!page ? (
              <p>Loading Jira releases…</p>
            ) : "error" in page ? (
              <p role="alert">{page.error}</p>
            ) : (
              <>
                {page.truncated && (
                  <p>
                    Only part of the release list is available. Archived
                    versions are hidden.
                  </p>
                )}
                {page.items.length ? (
                  <>
                    <label htmlFor="release">Release</label>
                    <select
                      id="release"
                      value={id}
                      onChange={(event) => choose(event.target.value)}
                    >
                      <option value="">Choose a Jira version</option>
                      {page.items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                    {selected && (
                      <p>
                        {selected.released ? "Released" : "Unreleased"} ·{" "}
                        {selected.releaseDate || "No release date set"}
                      </p>
                    )}
                    {selected && <Preview key={id} releaseId={id} />}
                  </>
                ) : (
                  <p>
                    No active versions found. Create a version in Jira Releases,
                    then refresh.
                  </p>
                )}
              </>
            )}
          </section>
          {registry?.reviewer && (
            <details>
              <summary>Gemini connection · project admins</summary>
              <p>
                Checks structured output using synthetic data only. No Jira
                content is sent. Successful results are cached. Google may
                charge for a new test.
              </p>
              <Button onClick={check} isDisabled={checking}>
                Check connection
              </Button>
              <p role="status">{checking ? "Checking Gemini…" : message}</p>
            </details>
          )}
        </>
      )}
    </main>
  );
}
