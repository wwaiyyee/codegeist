# Genesis — AI Release Intelligence for Jira

**Can checkout recover if the migration fails?** A Jira dashboard can show zero blockers and still leave that question unanswered.

Genesis is an Atlassian Forge app that reviews a release, links each finding to Jira work items and highlights what still needs verification. When a reviewer spots a mistake, the team can test a revised prompt against the current one before deciding whether to adopt it.

[Walk through the demo](RELEASE-WALKTHROUGH.md) · [Explore Evolution Lab](#8-evolution-lab) · [See benchmark results](#measured-gemini-results) · [Set up locally](#developer-setup)

### How a correction can improve the next review

```mermaid
flowchart TD
    A[Jira release] --> B[Review findings and evidence]
    B --> C[Admin verifies a correction]
    C --> D[Compare candidates with the active prompt]
    D --> E{Development checks pass?}
    E -->|No| F[Record development misses and rejection reasons]
    F -.->|Future proposals| D
    E -->|Yes| G{Held-out checks pass?}
    G -->|No| H[Keep the active prompt]
    G -->|Yes| I{Admin approves?}
    I -->|No| H
    I -->|Yes| J[Use the new parent for future reviews]
```

**What happened in the demo?** All three Gemini candidates matched the parent’s 80% recall. None earned promotion. The [interactive rehearsal](#try-promotion-and-rollback-without-model-calls) lets administrators practice approval and rollback with separate rule-based examples.

**Development MVP** · [Verification record](PROGRESS.md) · [Production review](PRODUCTION-REVIEW.md)

## Table of Contents

1. [Problem Statement](#1-problem-statement)
2. [Solution & Features](#2-solution--features)
3. [Architecture](#3-architecture)
4. [Tech Stack](#4-tech-stack)
5. [System Overview](#5-system-overview)
6. [Release Intelligence](#6-release-intelligence)
7. [Assessment and Human Review](#7-assessment-and-human-review)
8. [Evolution Lab](#8-evolution-lab)
9. [API Reference](#9-api-reference)
10. [Challenges Faced](#10-challenges-faced)
11. [Future Roadmap](#11-future-roadmap)

## 1. Problem Statement

A release owner needs to answer three questions that a status count alone cannot resolve.

| Question | Evidence from the demo |
|---|---|
| What could stop the release? | GD-1 describes checkout failures and a missing rollback procedure. Its Critical priority leaves it outside the Blocker count. |
| What still needs verification? | GD-2 says mobile regression tests are waiting for a build. The team has no test result yet. |
| Did the reviewer interpret the evidence correctly? | One AI review treated the recovery requirement as uncertain. GD-1 explicitly requires a verified recovery path. The open question is whether recovery works. |

That last distinction gives the team a specific correction to test. A revised prompt must catch more risks without lowering precision before it can advance to independent verification.

## 2. Solution & Features

| Jira project tab | What you can do |
|---|---|
| **Release intelligence** | Select a Jira version, inspect visible evidence, ask a question and authorize one assessment. |
| **History** | Reopen personal reports, follow citations to Jira and submit a correction against a finding. |
| **Evolution lab** | Review corrections as an administrator, compare candidate prompts with their parent and inspect rejected branches. Approve a qualifying version or roll back with a reason. |

Genesis advises the release owner. It never releases a Jira version.

## 3. Architecture

```mermaid
flowchart TD
    UI["Genesis · Jira project page"] --> R["Forge resolvers"]
    R <-->|Current user's permissions| J["Jira Cloud REST API"]
    R -->|Confirmed assessment| Q["Forge Async Events"]
    R -->|Admin experiment| Q
    Q <-->|Review or synthetic evaluation| G["Google Gemini"]
    Q --> K["Forge KVS"]
    R <--> K
    UI --> L["Local rehearsal · browser only"]
```

Forge pins the active prompt version when an assessment starts. Workers save progress between stages. When a requester reopens a report, Genesis checks access to the underlying Jira evidence again. Administrators reviewing corrections also need access to the cited evidence.

## 4. Tech Stack

| Layer | Technologies |
|---|---|
| Project page | React, TypeScript, Forge Custom UI, Atlaskit and Atlassian Design System tokens |
| Integration | Forge Bridge, Forge Resolver, Jira Cloud REST API |
| Execution | Node.js 26 on Forge, TypeScript, Forge Async Events, Zod |
| Model | Google Gemini via `@google/genai` |
| Storage | Forge KVS for evidence, assessments, corrections, prompt versions, experiments and audit entries |
| Testing | Vitest for backend logic and Jest for the frontend |

## 5. System Overview

Two workflows connect through a verified human correction.

1. **Review a release.** Select a version → preview evidence → confirm → run four reviews → inspect the report.
2. **Improve the reviewer.** Verify a correction → propose instructions → measure against the parent → verify qualifying candidates on separate cases → request human approval.

A prompt version controls how Genesis investigates future releases. Changing it leaves Jira work items and previous assessment results untouched.

## 6. Release Intelligence

Open **Genesis → Release intelligence** in a Jira project. Select a version or choose **Refresh releases** after changing a work item's **Fix versions** in Jira.

- The preview includes up to 12 visible issues, 360 characters per excerpt and four linked issue keys per issue. Genesis does not fetch external dependency bodies.
- An empty or truncated preview provides incomplete evidence. Check the issue list before continuing.
- Enter an optional concern such as *Can checkout recover if the migration fails?* Review the disclosure and confirm once for this assessment. A changed snapshot requires another review.
- Google receives the displayed evidence, optional question and prior stage outputs. Exclude sensitive data and review [Google's data terms](https://ai.google.dev/gemini-api/terms) before using a free tier.

## 7. Assessment and Human Review

| Stage | Question |
|---|---|
| Investigation | Which risks can be traced to visible work items? |
| Red team | What evidence challenges the initial interpretation? |
| Scenario | What could go wrong, and which consequences are hypothetical? |
| Decision | What action does the evidence support under the demo policy? |

The demo policy returns **HOLD** for an open Jira issue with Blocker priority. Unfinished work, missing evidence, uncertainty or high-impact findings can trigger **REVIEW_REQUIRED**. **ELIGIBLE** leaves final sign-off with a human.

In **History**, open the saved Synthetic Demo 1.0 assessment to see why it required review. One finding marked the recovery requirement as uncertain. The reviewer corrected that distinction using GD-1. The ticket confirms that recovery must be verified. Whether recovery will succeed remains unknown.

## 8. Evolution Lab

### Inspect prompt selection

In Evolution lab, select a Tree node to compare its instructions, retrieval settings and finding limit with its parent. Stats lists recent experiments and recall changes. Running batches refresh automatically. Use Refresh experiments to check immediately. Stats compares each measured child with its paired parent for recall, precision and tokens. The tree includes approved versions and the ten most recent experiments plus their indexed siblings.

Genesis recalculates scores from saved pairs of synthetic outputs. A failed development check stops evaluation before held-out verification. Only a passing candidate approved by an administrator can replace the active prompt as the next parent.

### Compare siblings

From a verified correction, choose **Generate 3 candidates**. The active investigation configuration is the parent. The three methods use a coverage checklist, comparison of adverse and reassuring evidence, and causal failure paths. The queue evaluates each synthetic parent case once per batch and reuses that exact result for each sibling. The candidate outputs are independent calls. Development uses six cases. Only passing candidates proceed to four separate held-out cases. Shared baseline tokens should be counted only once in batch totals.

Open **Compare** and select the batch or switch between development and held-out results. Select a prompt to inspect its rules and configuration. An administrator may approve any eligible child while its parent remains active. The next authorized experiment uses the newly active configuration. To restore an approved version, enter a reason in Approved versions and roll back. Neither activation nor rollback starts inference.

A three-candidate batch uses up to 43 calls before retries (3 proposals and 10 cases for each of 4 configurations). The installation attempt counter includes retries and includes new connectivity probes as of development 3.13.0. Check provider pricing and remaining allowance before starting.

### Development memory

Open **Evolution lab → Development memory** to see which risk categories were missed or over-reported. The server replays complete development pairs for the active version from recent experiment history. It counts the common baseline once per batch and counts each candidate separately. A promoted prompt can use its own prior development results as a starting point. A proposal stores its input summary so later results cannot rewrite its explanation.

Gemini receives aggregate category counts, prior rejected instructions and development rejection reasons. The summary excludes raw examples, per-case answers, verification metrics, held-out feedback and human free text. A verified correction describes one past observation. It does not establish facts about a new release.

Before spending calls on benchmarking, Genesis checks for repeated wording and similar combinations of reasoning methods and risk categories. It also checks coverage of missed parent categories and rejects narrow blocker-only instructions. These English keyword and overlap checks are heuristics. They can miss paraphrases or reject a legitimate variation. Screened proposals remain visible with their reason and no fabricated scores. Passing this screen gives no evaluation credit. The original development and independent verification checks still apply.

### Selection criteria

The synthetic benchmark counts each distinct cited risk category once per case. Recall measures how many expected risks the reviewer found. Precision measures how many reported risks matched expectations.

| Stage | Required outcome |
|---|---|
| Six development cases | Gain at least 10 percentage points of recall. Preserve precision, grounding and critical recall. Allow no critical misses or invalid citations. Use at most 120% of parent tokens. |
| Four held-out cases | Verify independently without a recall regression. Missing denominators block approval. |
| Human decision | A project administrator chooses an eligible candidate while the evaluated parent is still active. |

### Measured Gemini results

In [batch 916739aa](PROGRESS.md#synthetic-sibling-batch-916739aa), each candidate needed at least 90% development recall to advance.

| Configuration | Recall | Precision | Tokens |
|---|---:|---:|---:|
| Parent `b7589689` | 80% | 80% | 1,621 |
| Risk discovery | 80% | 80% | 1,617 |
| Evidence retrieval | 80% | 50% | 1,814 |
| Precision and uncertainty | 80% | 57.1% | 1,773 |

All three candidates tied the parent on recall. Genesis retained the rejected branches, skipped held-out evaluation and kept the parent active. This batch predates the changes to candidate diversity and development memory.

### Try promotion and rollback without model calls

Open the isolated rehearsal in **Evolution lab**. Select **Unfinished tests**, inspect its verification result and approve it. Repeat with **Missing recovery**, then roll back one generation. In the recorded rehearsal, development recall went from 33.3% to 66.7% to 83.3%.

The rehearsal uses deterministic rules and separate synthetic examples. It runs in the browser, makes no Forge writes and leaves the active Gemini prompt unchanged. Leaving the lab clears the exercise.

## 9. API Reference

The Custom UI calls internal Forge resolvers through `@forge/bridge`. Forge supplies the project context. See the [resolver entry point](src/index.ts) and [request contracts](src/contracts).

| Operation | Resolver names |
|---|---|
| Browse Jira releases | `listReleases`, `previewRelease` |
| Check provider connectivity | `checkInference` |
| Run and retrieve assessments | `startAssessment`, `getAssessment`, `listAssessments` |
| Manage corrections | `submitFeedback`, `listFeedback`, `reviewFeedback` |
| Evaluate proposals | `startExperiment`, `getExperiment`, `listExperiments` |
| Inspect versions and audit events | `getActiveVersion`, `listVersions`, `listAudit` |
| Govern versions | `approveCandidate`, `rejectCandidate`, `rollback` |

Preview a selected release without invoking Gemini.

```ts
import { invoke } from '@forge/bridge';

export function previewRelease(releaseId: string) {
  return invoke('previewRelease', { releaseId });
}
```

Success returns `{ data, hash, limits }`. On failure, display the returned `error` and let the user refresh or retry.

## 10. Challenges Faced

- **Repeated strategies.** Earlier proposals focused on confirmed blockers. Development memory now highlights missed categories. Similarity checks can still miss paraphrases or reject useful variations.
- **Changing permissions.** A historical report may become unavailable when issue visibility or release membership changes. This protects previously captured evidence.
- **Cost of fair comparisons.** Sharing one measured parent across siblings reduces duplicate calls. Retries still consume the installation allowance.
- **Browser reloads.** A Jira tab lost its controls during a development check. A fresh tab loaded successfully. The cause remains unconfirmed.

## 11. Future Roadmap

- Evaluate the revised generator on an authorized batch and measure whether it discovers more risk categories.
- Verify a qualifying Gemini candidate on held-out cases, then test human approval, subsequent generations and rollback in development.
- Validate permission isolation with a second Jira user and repeat browser reload checks.
- Complete privacy, retention and billing reviews before production deployment and external installation.

See the [implementation plan](implementation-solo.md) and [progress log](PROGRESS.md) for acceptance criteria and evidence.

## Developer setup

Use Node 22 LTS, npm and an authenticated Forge CLI. Run from the repository root.

```sh
npm ci
npm ci --prefix static/frontend
npm run build --prefix static/frontend
forge lint
```

The frontend uses its own npm peer resolution settings for the generated React Scripts toolchain. Rebuild it after editing static/frontend/src. The backend lives in src. Preserve the registered app ID in manifest.yml.

### Development

With developer access to this app, run `forge deploy --environment development` after validation. For a new site use `forge install --environment development --product jira --site YOUR-SITE.atlassian.net`. Existing installations need an upgrade for permission changes. Open Genesis from a Jira project. Development installation is separate from judge distribution.

### Checks and inference

Run `npm run typecheck`, `npm test`, and `npm run build`. The backend reads Jira project versions as the current user. The admin connection check sends only a fixed synthetic question to Google and caches the verified response in Forge KVS. Configure with `forge variables set --encrypt --environment development GEMINI_API_KEY` and redeploy. Never commit the value.

## Operational limits

The model endpoint is gemini-2.5-flash. [Google documents its redirect](https://ai.google.dev/gemini-api/docs/deprecations). Production calls should be reviewed against current pricing and data terms. Each installation defaults to 90 shared model attempts, including retries and new connection checks, with 24,000 input bytes before schema overhead and 4,096 output tokens per request. One worker runs at a time. Set GENESIS_ATTEMPT_LIMIT to an integer from 0 to 90 and redeploy to lower the ceiling. An invalid override blocks new calls. Existing counts are preserved. This is an application guard, not a billing-account spending cap. Do not distribute this development installation or assume quotas carry across sites.

The project is a development MVP. Historical reports may become unavailable when issue visibility or release membership changes. New assessments, corrections and their history entries expire 60 days from creation. The app hides expired reports and corrections, including legacy records. Physical expiry for pre-existing data requires a separate migration. Audit, version and experiment records remain until separately removed. Review lifecycle, privacy, sharing and cost controls before production. See [development evidence](PROGRESS.md).
