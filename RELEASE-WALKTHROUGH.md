# Genesis · finish P0 and record the demo

**Deadline** — December 22, 2026 at noon PST, which is December 23 at 04:00 in Kuala Lumpur. Submit early. Read the [official rules](https://codegeist2026.devpost.com/rules). The current development installation is separate from a judge installation.

## 1. Verify the development app without any model calls

1. Open Jira → Genesis Demo (GD) → Genesis → Release intelligence. Use the synthetic space only. Confirm the active ID. Select Synthetic Demo 1.0 and record the visible issue keys. Leave the Google consent box unchecked.
2. Open History as the original assessor. Reopen the existing report and follow its Jira citations. Return to Evolution lab as project administrator. Verify the original parent, correction, Tree, Compare, Stats and Development memory. These actions should leave the attempt count unchanged.
3. Create an unreleased version named Genesis TEMP plus today's time in GD → Releases. In Genesis choose Refresh releases and select it. Expect zero visible issues and no Analyze action.
4. Open GD-1 in Jira. Record the original Fix versions. Add the temporary version while retaining every original assignment. Refresh Genesis, reselect the temporary version and check that only GD-1 appears. Allow time for Jira search indexing.
5. Remove only the temporary assignment and recheck GD-1's original versions. Refresh Genesis. Confirm the temporary release is empty again. Only delete the temporary version you created after confirming nobody else references it. Verify Synthetic Demo 1.0 still shows the original keys. Stop if any original assignment changed. Jira edit history may remain.

### Optional Terminal helper instead of steps 3–5

Run this only on the approved GD site. The helper requires Node 22, installed root dependencies and an existing Jira API token compatible with site REST basic authentication. Prefer the manual route if you lack one. In zsh from the repository root, enter the hostname without https and type credentials privately. Do not paste credentials into chat or commit them.

```zsh
(
  read 'GD_SITE?Authorized GD hostname: '
  read 'JIRA_EMAIL?Atlassian email: '
  read -s 'JIRA_API_TOKEN?Jira API token: '
  echo
  export GD_SITE JIRA_EMAIL JIRA_API_TOKEN
  ./node_modules/.bin/vite-node scripts/check-gd.ts --confirm-gd
)
```

The helper checks the GD project and GD-1, collects real Jira data through the same snapshot parser as Genesis, and pauses twice for you to check the Forge UI. It runs cleanup on normal completion or a handled error. Wait for cleanup confirmation. If interrupted, inspect the exact printed temporary version name, remove only its GD-1 assignment, check for other references and finish step 5. This checks Jira REST under your account. It does not simulate a second user or prove Forge permissions.

## 2. Verify separation of roles

Use separate browser profiles with an authorized Jira project administrator and an ordinary member who has Browse Projects without Administer Projects. Use a production installation on an isolated test site for the final test. Development access can depend on Forge contributor status.

| Action | Administrator | Member |
|---|---|---|
| Read a release preview | Visible issues only | Visible issues only |
| Reopen the other person's private assessment | Denied | Denied |
| See the active configuration | Yes | Yes |
| Verify feedback, run experiments, approve or roll back | Yes, subject to state | No |
| Read a report after losing access to a cited issue | Denied | Denied |

Record the environment, date, observed result and redacted evidence for both accounts. A blank personal history alone does not prove denial. If a test exposes inaccessible evidence, stop release and record the failure privately.

## 3. Validate the improved generator

1. Only with separate inference authorization, verify the project spend and the installation count. A three-child batch can use 43 calls before retries. At the last observed 44 of 90 attempts, only 46 remained. Do not count on enough capacity for another assessment. The installation cap still applies during retries.
2. In GD → Evolution lab → Development memory, inspect the missed categories. Under the verified correction choose Generate 3 candidates once. Wait for the queue. Do not repeat the action on a slow refresh.
3. Open each branch. Inspect the frozen evidence, proposed instructions, and any pre-screen rejection. Compare development and held-out results separately. Record change in recall, precision, critical misses, grounding and tokens. The parent is measured once per case within the batch.
4. Six development cases must improve recall by at least 10 percentage points. The remaining quality and token checks must also pass. Four independent verification cases run only for passing candidates. An absent score is not a zero. Never lower thresholds to create a winner.
5. If every candidate fails, show the actual rejection, reasons and unchanged parent. This is the fallback allowed by implementation-solo.md. Do not claim successful live activation. If an eligible candidate exists, obtain explicit human selection. Record the previous ID, activate the chosen version, verify the pointer and audit entry, and only with fresh assessment permission check a new synthetic report's version. Restore the old approved ID with a reason and verify the audit entry even if reassessment fails. Do not start more experiments automatically.

## 4. Prepare and install production privately

1. Confirm a separate isolated Jira Software test site with Releases enabled, an owner and a member. Check external processing, retention, deletion and who may see audit identifiers. New reports and correction records expire after 60 days. Earlier records and other data classes need separate review. See [production review](PRODUCTION-REVIEW.md).
2. In a dedicated Google project configure a restricted Gemini API key. In [Google AI Studio billing](https://ai.google.dev/gemini-api/docs/billing#project-spend-caps) configure the approved project spending cap where supported, review usage and possible overages, and disable unwanted automatic reloads. Keep production funding separate from the development allowance. If spending cannot be bounded, pause. Do not type the key into command arguments.
3. From the reviewed commit, run each command separately. Stop at any failure.

```sh
npm ci
npm ci --prefix static/frontend
npm run typecheck
npm test
npm run build
forge lint -e production
```

4. Only after production authorization, configure the key at the encrypted prompt and set an approved per-installation attempt ceiling from 0 through 90. Zero disables new model calls. Replace the uppercase placeholders. Review the permission prompt before installing.

```sh
forge variables set --encrypt --environment production GEMINI_API_KEY
forge variables set --environment production GENESIS_ATTEMPT_LIMIT APPROVED_COUNT
forge deploy -e production
forge install -e production --product jira --site ISOLATED-SITE.atlassian.net
forge install list
```

5. Repeat steps 1 and 2 on the isolated site using its own disposable synthetic release and users. Do not run the GD-specific helper there. Production starts with separate storage. Create synthetic work items and set Fix versions explicitly. With authorization, run a fresh assessment, verify citations and report persistence, then verify a real correction if warranted. Check the attempt count and Google usage. Record results. Do not expect development reports to appear.
6. After independent distribution approval, go to the [Forge developer console](https://developer.atlassian.com/console/myapps/) → Genesis → Distribution → Edit. Choose **Sharing** for external judges, select Jira, complete the requested details, save and copy the installation link. Test it as a separate site admin on a fresh site. A private project URL or a link restricted to your organization cannot serve external judges. Follow [Forge distribution instructions](https://developer.atlassian.com/platform/forge/distribute-your-apps/).

## 5. Record a 3 min 45 s demo

| Time | Screen and action | Narration |
|---|---|---|
| 0:00–0:20 | GD → Releases → synthetic release | Can we recover if a migration fails? Show the two Jira issues and identify the sample as synthetic. |
| 0:20–0:50 | Release intelligence → select release | Show real issue keys, status and preview. Explain per-assessment consent. Avoid sending again while recording. |
| 0:50–1:35 | History → saved report → citation | Explain the four stages, the actual recommendation and the missing recovery evidence. Label saved footage. |
| 1:35–2:00 | Evolution lab → verified correction | A recovery requirement was explicit. Evidence that recovery actually works is a separate question. |
| 2:00–2:50 | Tree → Compare → Stats | Show sibling prompts, the shared control and an actual reason for rejection. For the recorded batch, recall stayed at 80% and precision fell to 50% on evidence retrieval. |
| 2:50–3:20 | Development memory → rejected instructions | Show the repeated context miss and the new methods. Identify unmeasured proposals honestly. Do not imply the old batch used the new generator. |
| 3:20–3:45 | Parent and audit history | Show the actual decision. If no winner exists, explain why retaining the parent mattered. Only show promotion and rollback if recorded live. |

Record actual Jira app footage. Hide unrelated tabs, tokens, emails, account IDs and confidential data. Mark time cuts. Use original or authorized assets. See [the narration and judge instructions](SUBMISSION.md).

## 6. Submission checklist

- Confirm eligibility, registration, ownership and third-party permissions. Use Apps for Software Teams. Only select a bonus category supported by the implemented modules.
- Provide a public YouTube demo link after publication approval. Aim under five minutes. Verify playback signed out. Provide English materials or translations.
- Include the tested external Forge installation link, installation and configuration instructions, project description and how Forge integrates with Jira. Complete all required Devpost fields. Add redacted screenshots of the preview, report, tree and comparison.
- Check both links outside your account. Keep the working app and inference allowance available during judging. After submission approval submit early, reopen the entry and save the receipt. Do not publish a private demo URL as judge access.
