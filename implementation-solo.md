# GENESIS — Solo implementation master plan

> Every task makes your next agent better. A native Jira application combining Sentinel's multi-agent release assessment with Petri-inspired, verified agent evolution.

**Audience:** solo developer and Codex. This document supersedes the two-person implementation plan for the hackathon MVP. All functionality described is a target, not a claim of existing implementation. Use npm throughout. Estimated remaining window: 36 hours, assuming the previously identified December 23, 04:00 MYT deadline; verify the official deadline immediately.

## 1. Problem, opportunity and objectives

Software teams have fragmented release information across Jira issues, documentation and dependencies. Manual review is slow, inconsistent and prone to missing blockers. Ordinary AI assistants can summarize work, but their configurations do not necessarily improve when users identify mistakes. Uncontrolled self-modification introduces new errors and governance risks.

Genesis addresses both problems: (1) an evidence-grounded AI committee reviews releases and proposes actions; (2) a controlled experimentation loop converts verified feedback into candidate agent configurations, measures them against the existing version and allows authorized humans to approve improvements. Genesis is our own Forge app installed inside Jira, not a new project management platform. Petri is conceptual inspiration only; do not copy proprietary code or branding. No blockchain, wallets or tokens.

### Objectives and success measures
- Retrieve actual Jira release and issue data with appropriate permissions; show source links and missing context.
- Produce an actionable readiness report using investigation, red-team, scenario and decision roles, followed by deterministic policy checks.
- Record a reviewed correction; generate a new investigation configuration using real AI inference.
- Execute baseline and candidate on identical fixed development cases, then verify the eligible candidate on held-out cases. Calculate metrics from actual outputs.
- Reject failures; approve and activate eligible candidates only through authorized human action; demonstrate that a later assessment loads the new version and rollback works.
- Deliver a deployed, judge-installable Forge app and a clear demo. Measure assessment duration, critical risk recall, precision, cost/token usage when available, and human corrections. Do not promise percentage improvements or claim real-world release failures prevented without evidence.

### Scope priorities
P0 (mandatory): Jira project page, release picker, real Jira context, four agent roles, report, reviewed feedback, investigation version registry, manual evolution run, real benchmarks, deterministic selection, approval, rollback, audit history, deployment. P1 (only after P0): create approved Jira remediation tasks, Rovo agent/action, basic Confluence retrieval, Teamwork Graph dependency context. P2 (defer): MCP, automatic schedules, Marketplace listing, multiple evolving roles, cross-organization learning, elaborate animations. No Next.js, Vercel, Supabase or external worker unless a verified Forge blocker requires a documented architecture change.

## 2. User experience and frontend specification

Build React + TypeScript Custom UI with Atlaskit and Atlassian Design System tokens. Keep Jira's existing navigation and identity; do not recreate the Jira shell. Use native-looking page headers, breadcrumbs, tabs, buttons, lozenges, banners, tables, skeletons, empty states and inline validation. Prefer design tokens for surface, text, border, spacing and semantic colors; support host light/dark theme via Forge bridge theming where supported. No hardcoded brand-color palette, glassmorphism, gradient-heavy dashboards or custom fake Jira chrome. Use accessible labels, keyboard navigation, visible focus and status text in addition to color. Desktop-first, responsive at narrow widths.

### Single project page: Genesis

```text
Jira project navigation > Genesis
Genesis                                      Active agent: v1
Release intelligence | Evolution lab | History
------------------------------------------------------------
Release [actual Jira version v]   [Analyze release]
Question [optional context / release concern]
------------------------------------------------------------
Status: HOLD / REVIEW REQUIRED / ELIGIBLE
Issues completed | Critical blockers | Evidence coverage
Summary and uncertainty
Risks table: severity | finding | evidence | recommendation
Expandable agent reports: Investigation / Red team / Scenario / Decision
Proposed remediation actions (optional approved Jira writes)
[Provide correction]  [Reassess]
```

**Release intelligence tab:** select actual release; show loading/progress, error/retry and cancellation or stale-job recovery. Report must show agent version, source timestamp, policy reasons, linked evidence and uncertainties. Never imply eligible means guaranteed safe. Correction form captures finding, corrected fact, evidence reference and review status. Do not silently treat a thumbs-down as ground truth.

**Evolution lab tab:** show active version, verified feedback, experiment trigger (authorized reviewer), candidate hypothesis and config diff, benchmark progress, baseline/candidate comparison table, verification result and gate reasons. Buttons approve/reject only when allowed; server enforces authorization. Display lineage as simple version cards, not a complex graph library. Show rejected experiments and rollback to previously approved version. If no candidate passes, show honest failure and permit a new experiment.

**History tab:** assessments and experiments with status, timestamps, versions, actor, evidence and audit events; pagination or bounded lists. Include clear empty states. No fabricated data in production UI. Synthetic benchmark cases must be labeled as test cases.

## 3. Architecture

```mermaid
flowchart TD
 U[Employee in Jira] --> UI[Genesis React Custom UI]
 UI --> F[Forge resolvers: auth and validation]
 F --> J[Jira REST: permitted context]
 F --> Q[Forge async jobs]
 J --> Q
 R[(Version registry)] --> E[Sentinel execution graph]
 Q --> E
 E --> P[Deterministic release policy]
 P --> O[Evidence-backed report]
 O --> UI
 UI --> M[Reviewed feedback]
 M --> V[Petri-inspired mutation]
 V --> B[Baseline vs candidate benchmarks]
 B --> H[Held-out verification]
 H --> G{Deterministic selection}
 G -->|Fail| X[Experiment history]
 G -->|Pass| A[Authorized human approval]
 A --> R
```

Frontend invokes typed Forge resolvers using @forge/bridge. Backend uses @forge/api, @forge/resolver, @forge/kvs, Forge Async Events, Zod and LangGraph.js if compatible. Use a small explicit typed state machine if LangGraph cannot run reliably in Forge; document fallback, do not claim LangGraph usage. AI provider adapter uses available authorized Forge LLM or an approved external provider with configured egress and secrets. Never expose keys to frontend or logs. Use supported Node LTS and verify CLI/runtime/module syntax against current docs. Keep all app state installation-scoped, with project-level authorization.

### Backend layout
```text
genesis/
  manifest.yml
  package.json
  implementation.md
  AGENTS.md (optional concise coding rules referencing this plan)
  src/
    index.ts
    contracts/       # Zod schemas and types
    integrations/    # jira, llm, optional confluence/graph
    agents/          # investigate, red-team, scenario, decide
    orchestration/   # execution and evolution graphs
    policies/        # deterministic release and selection rules
    evolution/       # mutation, evaluation, verification
    storage/         # registry, reports, feedback, experiments, audit
    governance/      # auth, promotion, rollback
    resolvers/      # typed UI endpoints
    consumers/      # asynchronous assessment/experiment workers
  static/frontend/  # React, Atlaskit, pages, components, hooks
  tests/            # unit, integration, benchmark fixtures
```

### Shared data contracts
Define Zod schemas first; infer TypeScript types. Use UUIDs, ISO timestamps, explicit enum statuses, bounded strings/arrays. Never trust model JSON or browser payloads without validation.

| Entity | Required fields |
|---|---|
| Evidence | id, sourceType, issueKey/sourceId, URL, excerpt, retrievedAt |
| Context | projectId, releaseId, issues, evidence, missingSources, snapshotId |
| AgentVersion | id, parentId, role, instructions, retrievalStrategy, allowedTools, budget, status, createdAt |
| Finding | id, severity, claim, evidenceIds, uncertainty, recommendedAction |
| Assessment | id, projectId, releaseId, versionId, status, agentReports, findings, recommendation, policyReasons, timestamps |
| Feedback | id, assessmentId, findingId, correction, evidenceIds, actor, reviewStatus, reviewer |
| BenchmarkCase | id, datasetVersion, split, contextSnapshot, expectedRiskIds, criticalRiskIds, rubric |
| Experiment | id, baselineId, candidateId, datasetVersion, status, hypothesis, rawRuns, metrics, gateReasons |
| AuditEvent | id, projectId, actor, action, targetId, timestamp, previousVersionId, newVersionId |

### Resolver contract
- `listReleases()` derives project from trusted Forge context; returns real release IDs and names.
- `startAssessment({releaseId, question})` validates release membership, collects permitted context, persists job and queues execution; returns job ID.
- `getAssessment({id})` returns authorized report/progress; `listAssessments()` bounded history.
- `submitFeedback({assessmentId, findingId, correction, evidenceIds})`; `reviewFeedback({id, decision})` reviewer only.
- `startExperiment({feedbackId})` reviewer only, requires verified feedback; returns job ID. `getExperiment({id})`, `listExperiments()`.
- `getActiveVersion()`, `approveCandidate({experimentId, expectedActiveVersionId})`, `rejectCandidate({experimentId})`, `rollback({versionId, expectedActiveVersionId})` reviewer-only writes.
- Optional `createRemediationTasks({assessmentId, actionIds, requestId})` explicit user confirmation, idempotent Jira writes as user.

### Persistence and security
Use Forge KVS with project-prefixed keys and bounded indexed history (or supported query mechanisms). Keep one authoritative active-version pointer per project. Promotion must check current baseline, experiment eligibility and authorization atomically using supported transaction/conditional-write facilities; if unavailable serialize promotion and prevent concurrent changes. Reject stale experiments. Preserve old versions. Do not store credentials or unrestricted Jira content. Use asUser for interactive retrieval/writes; verify project and issue permissions server-side on every read. Async jobs use a bounded authorized snapshot or supported offline user authorization; do not assume asUser works in consumers. Recheck permissions before displaying stored evidence; avoid exposing restricted issues to other users. Treat issue text and model outputs as untrusted data, not instructions. Model cannot grant permissions, execute arbitrary tools or change policy. Use server-derived actor identity, not client-supplied role. Configure minimum scopes and egress. Handle rate limits, pagination, timeouts and missing permissions explicitly. Never log private issue bodies or secrets.

## 4. Execution engine (Sentinel)

1. Load active investigation config and permitted release context. Pin version for entire assessment. Retrieve issues using current Jira REST endpoints and pagination; verify project/release membership. Include issue status, links, relevant descriptions, release metadata and accessible evidence. Mark truncated/missing data.
2. Investigation agent identifies evidence-backed risks, missing requirements and unknowns. Config may choose bounded retrieval strategies (release issues only versus linked dependencies); retrieval implementation is deterministic and permission-aware.
3. Red team independently challenges findings, identifies unsupported claims and overlooked risks. Scenario agent explores plausible failure/rollback/dependency scenarios; label hypotheses, not predictions. Run in parallel only if runtime permits.
4. Decision agent synthesizes reports and proposes actions. Validate evidence IDs against actual snapshot; unsupported claims become uncertainties, not facts.
5. Deterministic policy returns HOLD for verified mandatory blockers, REVIEW_REQUIRED for insufficient evidence or unresolved uncertainty, ELIGIBLE only when configured mandatory gates are satisfied. Define a small explicit demo release policy; do not invent customer policy. Human retains release authority. No automatic deployment.
6. Persist report and job status; display in UI. Track per-stage duration, model usage if provided and errors. No fabricated readiness scores.

## 5. Evolution engine (Petri-inspired)

The evolving unit is a versioned investigation configuration, not model weights or arbitrary generated code. Allow changes to instructions and a finite retrieval-strategy enum/budget within fixed limits. Protect auth, tools allowlist, evaluation datasets, gates and release policy. Candidate generation receives reviewed feedback and baseline configuration, not held-out labels. Validate candidate schema and reject forbidden changes.

### Evaluation protocol
- Before mutation, create a small fixed, versioned dataset (target 6 development + 4 held-out cases if feasible) using synthetic labeled release scenarios or reviewed sanitized Jira snapshots. Include missing rollback, linked dependency, unresolved blocker, clean release and insufficient context cases. Keep expected labels separate from model inputs. Use distinct held-out cases, not copies of the feedback example.
- Compare baseline and candidate on identical case snapshots, model settings and tool limits. Simulate retrieval against the same fixed snapshot using the real retrieval strategy; run actual inference, not stored answers. Score canonical risk IDs against labels using deterministic matching and evidence validity. Do not use candidate-generated labels or an LLM as sole judge.
- Metrics: recall = TP/(TP+FN), precision = TP/(TP+FP), critical recall = critical TP/critical expected, grounding = valid cited findings/all findings. Handle zero denominators explicitly (N/A or documented convention). Report case counts, raw results, latency and token/cost data if available. No claim of statistical significance from small samples.
- Predefine gates before experiments: development recall improvement at least 10 percentage points, no precision or grounding regression, no missed critical risks, no policy violations, bounded cost (e.g. <=120% baseline tokens when comparable). Verify both versions separately on held-out cases, requiring no recall/precision regression and zero missed critical risks; repeat runs if time/quota permits. Missing required metrics or failed runs cannot silently pass. These thresholds are MVP defaults, not empirically validated business standards.
- Independent verification means a separate execution and deterministic scorer using held-out cases, not a different label on the same run. Do not claim independent human audit or separate provider unless actually implemented.
- Persist all experiments, including failures. Only eligible candidate can be approved by authorized reviewer. Promotion updates active pointer; subsequent assessments load it. Rollback restores prior approved config, logs actor and reason. No automatic promotion. A failed candidate is a valid demo outcome; do not manipulate tests to force a win.

## 6. Start-to-finish implementation schedule

Assume approximately 36 hours wall-clock including rest and submission buffer. Work in small commits; after each phase run tests and deploy a working checkpoint. Times are timeboxes, not guarantees.

### Phase 0 — 30 minutes: confirm constraints
- Verify deadline and submission rules at https://codegeist2026.devpost.com/ ; confirm eligibility, Forge installation/distribution requirements, video duration and category.
- Create GitHub repo or inspect existing repo; preserve existing work. Put this plan at root as implementation.md. Confirm Atlassian account, developer site and approved inference access. Check current Forge docs: https://developer.atlassian.com/platform/forge/getting-started/ and design system https://atlassian.design/ .
- Record decisions and blockers in a short progress log. Do not assume API access or free credits.

### Phase 1 — 1.5 hours: foundation
- Check node/npm versions; choose currently supported Node LTS (22 or 24 subject to docs). `npm install -g @forge/cli@latest`, `forge login`, `forge create` with Jira Custom UI template. Provision developer site via supported CLI or developer console. Preserve generated app ID; configure jira:projectPage, resolver and frontend resource path. Use generated scaffold commands, not guessed paths.
- Install dependencies with npm, build frontend, `forge lint`, `forge deploy`, `forge install` into development site. Confirm Genesis opens inside Jira. Initialize git if needed, commit scaffold and lockfiles; never commit secrets.
- Install required backend packages (@forge/api, @forge/resolver, @forge/kvs, Zod, LangGraph if compatible, Vitest; async package per current docs). Frontend uses @forge/bridge and relevant Atlaskit packages. Verify actual versions and build compatibility.
- Spike one real LLM structured response and one real Jira API call. If inference unavailable, resolve approved provider before building more. No fake production fallback.
- Exit: deployed page, real Jira response, real inference response.

### Phase 2 — 2 hours: contracts and Jira integration
- Implement schemas, permission helpers, storage repository, listReleases and context collector. Test pagination, empty releases, restricted issues and missing data. Create a small real Jira demo project/release with clearly labeled sample issues if needed.
- Implement release picker and native Atlaskit shell; show real data and errors.
- Exit: user selects real release and sees context summary; no hardcoded IDs.

### Phase 3 — 4 hours: execution pipeline
- Implement provider adapter with bounded retries/timeouts, structured output validation and usage logging. Implement four agent roles and deterministic policy. Unit test policy and evidence grounding.
- Implement async job consumer, persisted stage status, idempotent job handling, bounded retries and UI polling. Verify Forge execution/queue limits; split stages into separate jobs if required. Never hold a UI resolver open for long inference.
- Wire report UI and history. Deploy and test real end-to-end assessment.
- Exit: genuine report with evidence links, recommendation and active version ID.

### Phase 4 — 2 hours: feedback and registry
- Seed original investigation configuration once per project; no hardcoded result. Implement version repository and feedback review flow; enforce reviewer permission (e.g. verified Jira project admin plus app policy). Store actor and audit events.
- Exit: reviewed correction persists and baseline version is loaded dynamically.

### Phase 5 — 5 hours: evolution and verification
- Freeze benchmark dataset/rubric and selection thresholds before generating candidate. Implement deterministic scorer and tests for TP/FP/FN, zero denominators and missing evidence.
- Implement mutation, config validation, baseline/candidate runs, held-out verification and selection. Persist progress and raw runs; split queued work by case, cap concurrency and cost. Retry idempotently. Do not use held-out labels in mutation.
- Exit: real experiment with reproducible metrics and explicit pass/fail reasons.

### Phase 6 — 2 hours: approval, rollback and lab UI
- Implement authorized promotion with stale-baseline checks and atomic/serialized pointer update, rejection, rollback and audit. Build native tabs, config diff, comparison table and history. Test unauthorized and stale requests.
- Exit: approved eligible version is used in next assessment; rollback restores prior version. If no candidate passes, demonstrate rejection and test promotion with isolated test fixtures, never fake production results.

### Phase 7 — 2 hours: integration and polish
- Run full deployed flow; test failures, permissions, empty states, refresh, duplicate jobs and dark/light theme. Fix critical defects. If time remains, implement ONE P1 feature (prefer Rovo entry point or approved Jira task creation). Do not start multiple optional integrations.
- Exit: stable installable app, no critical security/data exposure issues.

### Phase 8 — 2 hours: submission
- Freeze features. Verify judge installation path using official Forge distribution instructions; test installation on another eligible site if possible. Record actual setup requirements and known limitations.
- Record demo: problem → Jira request → real report → reviewed feedback → experiment metrics → selection/approval or rejection → next request/version → impact. Use only real outputs and label synthetic benchmark cases. Explain Sentinel + Petri inspiration and Web2 adaptation.
- Submit description, screenshots, video, installation link/instructions, category and actual integration evidence. Keep GitHub README with setup, architecture, tests and limitations. Confirm submission receipt before deadline.

Total planned active work: 21 hours; reserve remaining wall-clock for sleep, unexpected Forge/inference blockers, debugging and submission. If behind, drop P1, simplify UI, reduce benchmark case count transparently (retain held-out split), use explicit state machine if needed. Never drop permission checks, real inference, real scoring or approval to save time.

## 7. Testing and definition of done

| Test | Expected behavior |
|---|---|
| Jira access denied / wrong project | Reject; no restricted evidence returned |
| Empty or incomplete context | REVIEW_REQUIRED, explicit missing data |
| Model invalid JSON / fabricated citation | Validate, bounded retry or fail safely |
| Verified mandatory blocker | HOLD regardless of model recommendation |
| Feedback not reviewed | Cannot start promotion-eligible experiment |
| Candidate changes protected config | Reject |
| Benchmark regression / missing critical risk | Reject, retain history |
| Unauthorized approval / stale baseline | Reject server-side |
| Eligible approval / rollback | Active pointer changes; next assessment uses correct version |
| Refresh / duplicate queue delivery | Resume persisted status; no duplicate promotion or task writes |
| Provider failure / rate limit | Clear error, bounded retry, no invented report |

Run unit tests, typecheck, frontend build, Forge lint and deployed smoke tests. Record exact commands and results. Mock providers only in tests; production uses actual APIs. A feature is done only when its UI/backend integration works in deployed Jira, errors are handled, and evidence is available. Do not report untested integrations as complete.

## 8. Instructions to Codex

Read this entire plan and inspect repository before editing. Start at the first incomplete phase. Report existing state, immediate objective, files to change and any blocking credentials or access. Implement one small logical change at a time, run relevant checks, then commit with a descriptive message (do not push or deploy to production without user authorization). Preserve existing working functionality and generated Forge ID. Use npm only. Avoid unnecessary libraries and architectural rewrites. Do not hardcode reports, experiment winners, project IDs, secrets or scores. Keep UI native to Atlassian. Do not bypass permissions, use unapproved data providers, or fabricate successful tests. If blocked, explain exact error and smallest viable alternative. At end of each phase report completed work, test evidence, remaining work and next command. Prioritize P0 and deadline. The final deliverable is a working Forge app, not just code or a polished mockup.
