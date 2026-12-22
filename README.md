# Genesis

[Release walkthrough, live Jira test and demo sequence](RELEASE-WALKTHROUGH.md)

A Jira project page for release assessment. The current milestone and verification evidence are in [PROGRESS.md](PROGRESS.md). Follow [the master plan](implementation-solo.md) for scope and acceptance tests.

## Local setup

Use Node 22 LTS, npm and an authenticated Forge CLI. Run from the repository root.

```sh
npm ci
npm ci --prefix static/frontend
npm run build --prefix static/frontend
forge lint
```

The frontend uses its own npm peer resolution settings for the generated React Scripts toolchain. Rebuild it after editing static/frontend/src. The backend lives in src. Preserve the registered app ID in manifest.yml.

## Development

With developer access to this app, run `forge deploy --environment development` after validation. For a new site use `forge install --environment development --product jira --site YOUR-SITE.atlassian.net`. Existing installations need an upgrade for permission changes. Open Genesis from a Jira project. Development installation is separate from judge distribution.

## Checks and inference

Run `npm run typecheck`, `npm test`, and `npm run build`. The backend reads Jira project versions as the current user. The admin connection check sends only a fixed synthetic question to Google and caches the verified response in Forge KVS. Configure with `forge variables set --encrypt --environment development GEMINI_API_KEY` and redeploy. Never commit the value.

## Architecture and boundaries

- Jira project page → Forge resolvers → Jira REST as the current user. The release preview covers up to 12 visible issues, 360 characters per excerpt and four link keys per issue. It does not retrieve external dependency bodies. An empty or truncated snapshot cannot be treated as complete evidence.
- Select a version and inspect the preview. Confirmation applies to one assessment. A changed snapshot requires another review. Google receives the displayed evidence, optional question and outputs from earlier stages. Do not submit sensitive data. Review [Google's terms](https://ai.google.dev/gemini-api/terms) before using a free tier.
- A typed state machine runs Investigation, Red team, Scenario and Decision as separate Forge Async Events. The project registry pins one version per job. Forge KVS holds snapshots, reports, feedback, configuration versions, benchmark results and audit entries. Reports are limited to the requester and rechecked against visible Jira issues. Project administrators can review submitted corrections if they retain evidence access.
- The example policy requires HOLD for an open Jira priority named Blocker. Other unfinished work, missing evidence, uncertainty and high-impact findings require review. ELIGIBLE is advisory. Genesis never releases a Jira version.
- History shows recent personal assessments. Evolution lab shows admin review, benchmark metrics, raw synthetic runs, audit and version controls. Mutation receives risk categories, certainty indicators, the baseline, the assigned objective, earlier sibling configurations and the development memory described below. The model never receives correction text or benchmark labels.
- Synthetic dataset v1 has six development and four held-out cases. A distinct cited risk category counts once per case. Missing denominators are N/A and block promotion. Development recall must gain at least 10 percentage points. Precision and grounding cannot regress, no critical misses or invalid citations are allowed, and candidate tokens must be at most 120% of baseline. Held-out recall cannot regress. A rejected experiment keeps its results. Approval and rollback require project administration rights.

## Operational limits

The model endpoint is gemini-2.5-flash. [Google documents its redirect](https://ai.google.dev/gemini-api/docs/deprecations). Production calls should be reviewed against current pricing and data terms. Each installation defaults to 90 shared model attempts, including retries and new connection checks, with 24,000 input bytes before schema overhead and 4,096 output tokens per request. One worker runs at a time. Set GENESIS_ATTEMPT_LIMIT to an integer from 0 to 90 and redeploy to lower the ceiling. An invalid override blocks new calls. Existing counts are preserved. This is an application guard, not a billing-account spending cap. Do not distribute this development installation or assume quotas carry across sites.

The project is a development MVP. Historical reports may become unavailable when issue visibility or release membership changes. New assessments, corrections and their history entries expire 60 days from creation. The app hides expired reports and corrections, including legacy records. Physical expiry for pre-existing data requires a separate migration. Audit, version and experiment records remain until separately removed. Review lifecycle, privacy, sharing and cost controls before production. See [development evidence](PROGRESS.md).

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
