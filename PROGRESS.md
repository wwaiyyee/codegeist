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

## Synthetic sibling batch 916739aa

The approved development batch used the verified demo correction. All four configurations ran the same six synthetic development cases. The control was measured once per case. Each candidate has twelve paired log entries, including the shared control. These are observations from the deployment, never UI defaults.

| Configuration | Recall | Precision | Critical recall | Grounding | Tokens | Model time (ms) |
|---|---:|---:|---:|---:|---:|---:|
| Parent b7589689 | 80% | 80% | 100% | 100% | 1621 | 5952 |
| Risk discovery 7bf04627 | 80% | 80% | 100% | 100% | 1617 | 6672 |
| Evidence retrieval a80df5d0 | 80% | 50% | 100% | 100% | 1814 | 6829 |
| Precision and uncertainty ccb67f80 | 80% | 57.1% | 100% | 100% | 1773 | 6886 |

All three failed the required 10 percentage point recall gain. Two also regressed on precision. Verified all rejection reasons in Jira, all held-out scores absent and the original version active. No live approval, assessment under a promoted version or rollback was possible. Do not initiate further inference without separate approval.

The attempt counter advanced from 17 to 44, matching three proposals plus 24 scored calls. At [Google standard rates](https://ai.google.dev/gemini-api/docs/pricing) for the [routed model](https://ai.google.dev/gemini-api/docs/deprecations), assume 40,000 input tokens including schema margin and 4,096 output tokens per attempt. At USD 0.30 and 2.50 per million respectively, this estimates USD 0.02224 per attempt. The conservative previous estimate allowed 17 attempts and three probe attempts (USD 0.4448). Preflight allowed up to 43 new calls before retries (USD 0.95632), with 90 total installation attempts plus three probe attempts (USD 2.06832). The actual 27 new attempts give a conservative estimate of USD 0.60048 for the batch and USD 1.04528 cumulative. This is a planning estimate for Genesis only, not an invoice.

## Release review

- Added development trend bars, paired baseline markers, a remaining-attempt check before queueing and sibling history references for new batches. Expanded judge instructions and prepared [production review](PRODUCTION-REVIEW.md). Production lint passed without deployment. No sharing or submission.
- npm run typecheck, npm test (22 backend and 8 frontend), npm run build and git diff --check passed. Warnings remained for third-party source maps.
- Forge lint passed and development 3.10.0 deployed. Reopened Jira, checked all four persisted branches, switched between recall, precision and tokens, and selected the risk discovery bar to open its matching decision. The installation counter remained at 44.

## Candidate quality · development memory

- Replayed the two recorded baseline batches and four measured candidates in Jira on development 3.11.0. The parent missed context twice. Candidates missed context four times and over-reported testing five times, blockers twice and rollback twice. The attempt counter stayed at 44.
- Proposal generation now uses development error counts, rejected instructions and their development reasons. It treats the correction as historical feedback. The three methods are coverage audit, evidence contrast and failure paths. Proposals must address observed parent misses. English word overlap and method/category signatures screen out repetitive strategies before case inference.
- The lab exposes current development memory and the frozen input summary for new proposals. Only comparable development runs feed learning. A change to verification outputs does not alter the summary. The evaluation dataset, scoring thresholds and manual promotion rules are unchanged.
- Added conditional guidance for the observed context and testing confusion. Type checking, build, 27 backend and 8 frontend tests and git diff --check passed. No measured improvement is claimed from these checks.
- Forge lint passed and development 3.12.0 deployed with the conditional generation guidance. New live inference requires separate authorization.

## Readiness check · December 22

- Exported commit 357adac to a fresh temporary directory, installed both lockfiles with npm ci, and passed type checking, all 35 existing tests and the frontend build. Forge production lint found no issues. Forge reported a single up-to-date development installation. No production deployment.
- Added five automated checks using simulated Jira or Forge Bridge responses. They cover a blank project and refresh, empty versions, stale confirmation after membership changes, lost access to stored evidence, administrator versus member permissions, pagination, issue limits and rate limits. The expanded suite passed 31 backend and 9 frontend tests. Type checking, build and git diff --check passed. Third-party source map warnings remain.
- Browser host unavailable after reconnect attempts. The approved temporary GD version test could not start. No version was created, no issue was changed, and no Gemini call was made. Prior live development evidence used synthetic issues stored in Jira. The new tests do not establish production readiness.

## Release preparation · development 3.13.0

- Added 60-day expiry anchored at creation for new assessment evidence, corrections and their indexes. Reads reject expired reports and corrections even before physical deletion. Legacy physical deletion, audit and version retention need separate review. New probe attempts and retries now share the installation ledger. GENESIS_ATTEMPT_LIMIT permits a lower ceiling or disabling new inference.
- Type checking, 34 backend and 9 frontend tests, build and Forge lint passed. Forge deployed 3.13.0 in development and confirmed one up-to-date development installation. Production lint passed. Third-party source map and optional supports-color warnings remain.
- Added a GD-only manual helper and RELEASE-WALKTHROUGH.md. The helper passed TypeScript and a simulated run covering temporary assignment, digest change, restoration and cleanup. Browser host unavailable and Jira REST credentials absent. No live GD mutation, Gemini calls, account changes, production installation, sharing or submission occurred. Use the walkthrough for the outstanding live checks.

## 2026-12-22 · GD development validation

- User screenshots showed temporary membership changing from empty to GD-1 and back to empty, with both original issues preserved. User confirmed temporary version deletion.
- Opened the saved REVIEW_REQUIRED report in Chrome and followed both citations to the matching Jira issues. Checked candidate selection, Compare, Stats, raw results access, development memory and verified correction history.
- All four candidates failed development. Batch 916739aa tied baseline recall at 80% across three candidates. Held-out checks were skipped. Only b7589689 remained approved and active. Attempts stayed at 44/90.
- The original Chrome tab appeared blank after reload. Opening the same project in a fresh tab restored the tree, memory counts and report. Investigate if reproducible. Live improved generation, held-out qualification, activation, rollback and cross-user access remain unverified. No new inference or production changes.

## Development 3.14.0 · isolated rehearsal

- Added a session-only Evolution lab exercise with independent rule examples, development misses, ranking, verification, manual selection and rollback. It has no Forge writes or inference. This does not qualify a live prompt.
- In GD Chrome, selected Unfinished tests then Missing recovery (development recall 33.3% → 66.7% → 83.3%), rolled back twice, then reselected Unfinished tests. Active b7589689 and 44/90 attempts unchanged. Chrome reload again lost the Jira page controls before Forge could be inspected. A fresh tab loaded successfully. Cause unresolved.
- Typecheck, 35 backend and 10 frontend tests, build and Forge lint passed. Deployment succeeded with optional supports-color warning. Added mocked Jira permission isolation checks. Live second-user checks, real generation and held-out qualification, live promotion, production and distribution remain outstanding.

## 2026-12-23 · README

Reorganized the README around the Jira workflow and separated measured Gemini results from the local rehearsal. Checked local links, heading anchors, 18 resolver names and four benchmark rows. Documentation only. Live verification and release tasks remain open as listed above.

## 2026-12-24 · README introduction

Added a release example and prompt selection diagram. Distinguished measured results from rehearsal and aligned the runtime table with manifest.yml. Verified 24 local links and anchors with Python and ran git diff --check. GitHub diagram rendering remains unchecked. No deployment or credential changes.
