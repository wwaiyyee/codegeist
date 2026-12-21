# Genesis progress

## 2026-12-21 · Phase 0 / foundation

- [Official rules](https://codegeist2026.devpost.com/rules) checked. Deadline Dec 22 noon PST = Dec 23 at 04:00 MYT. Target Apps for Software Teams. Prepare English materials, public YouTube demo under five minutes and a working judge installation link. Personal eligibility and submission remain unconfirmed.
- main matched origin/main at 732bf9e before relocation. Moved the generated Forge project to the repository root and replaced the empty root lockfile. Preserved the app ID and project page module key. implementation.md links to implementation-solo.md.
- Node 22.23.4, npm 10.9.9. npm run build --prefix static/frontend compiled successfully (legacy tooling warnings). forge lint found no issues. forge install list confirmed development major 2 installed in Jira. No production deployment.
- Next checkpoint requires a real Jira response and approved structured inference. [Forge LLM pricing](https://developer.atlassian.com/platform/forge/runtime-reference/forge-llms-api-pricing/) has no free allowance. No test results or later phases assumed.

## Phase 1 · verified development checkpoint

- npm run typecheck passed. npm test passed 6 tests. npm run build succeeded with React Scripts, Browserslist and Atlaskit source map warnings. Forge packaging warned about optional supports-color.
- forge lint -e development --approve MAJOR_VERSION_RULE passed. forge deploy -e development --approve MAJOR_VERSION_RULE --non-interactive deployed 3.0.0 after moving noEmit to the typecheck command. forge install --upgrade --non-interactive --confirm-scopes --site one-atlas-z3g5r.atlassian.net --product jira --environment development succeeded. Google egress means this version lacks Runs on Atlassian eligibility.
- Observed the installed CLSD project page. Jira returned no active versions. Synthetic structured response verified with 34 tokens on gemini-3.5-flash-lite (Google redirects gemini-2.5-flash). No Jira data sent to Google by the probe.
- Next: Phase 2 context collector and labeled demo release. Keep the initial USD 5 ceiling, temperature 0.2, max 4096 output tokens, two concurrent calls and two transient retries. Verify data handling before using actual issue text.

## Phase 2 · development 3.1.0
npm run typecheck, npm test (9 passing), npm run build, forge lint and forge deploy -e development --non-interactive succeeded. Confirmed membership checks, missing fields and snapshot fingerprints in tests. The available service desk has no active release, so populated Jira preview verification is pending. Next add explicit per-assessment confirmation, bounded jobs and deterministic policy.

## Phase 3 · development 3.2.0
Typecheck, 11 tests, build, Forge lint and development deploy passed. Queue stages use a typed state machine so each Forge event persists exactly one stage before handing off. LangGraph is not used. The preview fingerprint excludes timestamps, includes release and visible issue contents, and is rechecked at confirmation. No live release sent. Report and history verification pending a populated release.

## Phase 4 · development 3.3.0
Typecheck, 11 tests, build, Forge lint and development deploy passed. Project-admin feedback review is serialized and recorded atomically with audit events. Registry is seeded lazily per project. Deployed feedback verification pending a report. Next verify deterministic metrics with frozen synthetic inputs before mutation.

## Phase 5 · development 3.4.0
Backend typecheck, 15 tests, Forge lint and development deploy passed with unchanged frontend. Frozen synthetic-1 has six development and four held-out cases. Each queue step executes one inference and records usage. No reviewed correction or actual experiment result yet. Next verify serialized governance and surface metrics.

## Phase 6 · development 3.5.0
npm run typecheck, npm test (17 passing), npm run build, forge lint and forge deploy -e development --non-interactive passed. Added comparison, approval, rejection and rollback. A project lock serializes writes and a KVS transaction updates pointer, experiment, immutable version and audit event. Both gates are recalculated. Fixture tests verify stale and unauthorized requests. No production release, live approval or performance claim.

## Phase 7 · development 3.6.0

- Installed in a private team-managed Jira software project, Genesis Demo. Created Synthetic Demo 1.0 with two synthetic tasks. The preview returned exactly those tasks. Confirmed once and ran the four-stage assessment in 3.5.0. The report showed REVIEW_REQUIRED, 0/2 complete, 2/2 cited, unfinished work, unresolved uncertainty and high-impact findings. The site uses Critical rather than Blocker, so the explicit Blocker gate did not trigger.
- Observed stage time and usage in Jira. Investigation 1332 ms / 494 tokens, red team 1219 ms / 534 tokens, scenario 1407 ms / 680 tokens, decision 1191 ms / 677 tokens. Total reported tokens 2385. Durations exclude queue wait. No inference cost inferred from usage.
- 3.6.0 groups related observations, supports certainty corrections and displays elapsed time. npm run typecheck, npm test (20 passing), npm run build, git diff --check, forge lint and development deployment passed. Mocked integration tests cover duplicate delivery, early rejection, rollback and replay.
- Reopened persisted report in History after deployment. With human authorization, corrected the uncertain recovery requirement, verified the review audit entry and launched one synthetic experiment. No promotion authorized.

## Phase 7 · development 3.7.0

- Verified the active investigation version remained unchanged and the queued experiment generated a new configuration. Observed the two initial development runs. Chrome changed focus during the final results check. Final metrics and candidate status still require verification.
- Release preview limits, review counts, benchmark counts and history statuses now come from server data. Admin controls use live project permissions. The frozen labeled dataset remains server-side. No report, winner, version ID or Jira project is seeded into the production UI.
- npm run typecheck passed. npm test passed 20 backend and 3 React tests using isolated mocks. npm run build succeeded with third-party source map warnings. git diff --check and forge lint passed. forge deploy -e development --non-interactive deployed 3.7.0. Live promotion, rollback, dark mode and narrow layout validation remain pending.

## Prompt evolution and benchmark replay

- Verified Tree and Stats on the Forge development deployment in Jira. The synthetic-1 experiment completed six paired development cases (12 runs). Parent and candidate recall were both 80%. Precision rose from 66.7% to 80%, tokens fell from 1,737 to 1,662 and both had 100% critical recall and grounding.
- The required 10 percentage point recall gain was absent. Genesis rejected the candidate and skipped all four held-out cases. The original parent remains active. Replaying saved outputs required no new inference.
- Type checking, build and 27 tests passed (21 backend and 6 frontend). Live promotion and rollback remain untested.

## Development 3.9.0 · sibling evaluation

- Added a three-candidate option, separate objectives and duplicate configuration checks. Each batch shares fresh baseline outputs within that batch only. The existing single-worker queue, frozen cases, quality checks and human approval remain in force.
- Type checking, 22 backend tests, 7 frontend tests, build and Forge lint passed. Build warnings concern third-party source maps and optional supports-color. Deployed to development. Isolated tests exercised rejection, two eligible siblings, choosing the second eligible sibling, stale approval prevention, branching and rollback.
- Verified the attempt counter at 17 before starting one approved synthetic batch. Observed three generated nodes and the prior rejected branch on the live Jira dark theme. Switched to Compare at 300% Chrome zoom. Restored zoom and light theme.
