import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { invoke, router } from "@forge/bridge";
import App from "./App";
import { Experiments } from "./Experiments";

jest.mock("@forge/bridge", () => ({
  invoke: jest.fn(),
  router: { open: jest.fn() },
}));
const version = {
  id: "agent-live",
  parentId: null,
  config: {
    instructions: "Inspect records",
    budget: 2,
    retrievalStrategy: "links",
  },
};
const mock = invoke as jest.Mock;
beforeEach(() => {
  jest.clearAllMocks();
  Object.defineProperty(window, "crypto", {
    value: { randomUUID: () => "request-token" },
    configurable: true,
  });
});
test("renders the selected Jira snapshot, opens evidence and resets consent after edits", async () => {
  mock.mockImplementation(async (name) => {
    if (name === "getActiveVersion") return { version, reviewer: false };
    if (name === "listReleases")
      return { body: { items: [{ id: "23", name: "Received release" }] } };
    if (name === "previewRelease")
      return {
        hash: "digest",
        limits: { issues: 7, excerpt: 100 },
        data: {
          issues: [
            {
              id: "APP-42",
              url: "/browse/APP-42",
              done: true,
              links: [],
              excerpt: "Current evidence",
            },
          ],
          missingSources: [],
          retrievedAt: new Date().toISOString(),
        },
      };
    if (name === "startAssessment") return { error: "Refresh required" };
    throw Error(name);
  });
  render(<App />);
  fireEvent.change(await screen.findByLabelText("Release"), {
    target: { value: "23" },
  });
  fireEvent.click(await screen.findByText("APP-42"));
  expect(router.open).toHaveBeenCalledWith("/browse/APP-42");
  expect(screen.getByText(/Up to 7 issues/)).toBeTruthy();
  const consent = screen.getByRole("checkbox");
  fireEvent.click(consent);
  fireEvent.change(screen.getByLabelText("Optional concern"), {
    target: { value: "testing" },
  });
  expect((consent as HTMLInputElement).checked).toBe(false);
  fireEvent.click(consent);
  fireEvent.click(screen.getByText("Analyze release"));
  expect(await screen.findByText("Refresh required")).toBeTruthy();
  expect(mock).toHaveBeenCalledWith("startAssessment", {
    releaseId: "23",
    requestId: "request-token",
    confirmed: true,
    hash: "digest",
    question: "testing",
  });
  fireEvent.click(screen.getByText("Evolution lab"));
  expect(screen.queryByText("Run experiment")).toBeNull();
});
test.each(["eligible", "rejected"])(
  "only offers approval for %s when the server permits it",
  async (status) => {
    const act = jest.fn();
    mock.mockImplementation(async (name) =>
      name === "listVersions"
        ? { items: [version] }
        : {
            plan: { development: 3, heldOut: 1, totalRuns: 8 },
            items: [
              {
                id: "trial",
                status,
                baseline: version,
                metrics: [],
                gateReasons: [],
                runs: 6,
                createdAt: new Date().toISOString(),
              },
            ],
          },
    );
    render(
      <Experiments version={version} revision={0} busy={false} act={act} />,
    );
    await waitFor(() =>
      expect(screen.getByText(/6 of 8 possible runs/)).toBeTruthy(),
    );
    const approve = screen.queryByText("Approve and activate as parent");
    if (status === "eligible") {
      fireEvent.click(approve!);
      expect(act).toHaveBeenCalledWith("approveCandidate", {
        experimentId: "trial",
        expectedActiveVersionId: version.id,
      });
    } else expect(approve).toBeNull();
  },
);
