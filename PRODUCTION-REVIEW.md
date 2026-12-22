# Genesis production review

**Decision pending.** This is a release candidate for review. Production, external installation, sharing and Devpost submission are paused. No production key is included.

## Release boundary

- Review the exact Git commit and the registered Forge app in manifest.yml. The backend runs on Node 26 arm64. The Jira project page, consumer and resolver retain their existing identifiers.
- Permissions are read:jira-work and storage:app. The app reads Jira as the user. No Jira mutation scope is requested. Administrators can change the app's active project configuration. Custom UI permits inline styles.
- The only declared external fetch destination is generativelanguage.googleapis.com. Review Google processing terms and data retention. This app is ineligible for Runs on Atlassian. Restrict testing to non-confidential synthetic issues. Release evidence, questions and earlier stage outputs go to Gemini after confirmation. Prompt evaluation uses reviewed categories, certainty, prompt configurations and synthetic cases.
- Forge KVS retains assessments, corrections, benchmark runs, cached controls, versions and audit records. New assessment and correction records and their indexes have a 60-day TTL anchored at creation. Expired assessments and corrections are hidden on read. [Forge physical deletion can lag by 48 hours](https://developer.atlassian.com/platform/forge/storage-reference/kvs-api/). Approve the retention window and plan legacy deletion separately. Audit, synthetic experiment and version data have no scheduled deletion. Review who can see audit account IDs.
- Use a dedicated production project and restricted Gemini API key with provider-side cost controls. Never reuse the development test budget. The 90-attempt guard is per installation, covers new connectivity probes and does not enforce aggregate billing across sites. Production release is blocked until spending and data handling are approved.

See [the release walkthrough](RELEASE-WALKTHROUGH.md) for the detailed acceptance and demo sequence.

## Review sequence

1. Reproduce the build from the reviewed commit in a clean checkout with npm ci at the root and in static/frontend. Run npm run typecheck, npm test, npm run build and forge lint -e production. Review warnings and dependency advisories.
2. Confirm production authorization separately. Only after approval, configure GEMINI_API_KEY using the encrypted interactive Forge prompt in production. Never include the value in a command line, log or screenshot. Deploy the reviewed commit to production. Keep external sharing disabled.
3. On an approved isolated test site, verify permissions for a member and a project administrator. Check the preview, consent reset, evidence links, assessment history, verified correction and installation attempt ledger. Obtain separate inference approval before execution. Never use the development result as evidence of a production run.
4. Verify the active version before and after any authorized approval. Roll back through Approved versions with a reason and confirm the audit record. If application code fails, stop new jobs, review storage compatibility and redeploy a known good compatible commit after approval. Prompt rollback alone does not revert code.
5. Obtain separate permission before enabling sharing, installing externally, publishing footage or submitting. Verify a fresh installation with the judge instructions in SUBMISSION.md. Retain the deployment record and receipt privately.

See the [Forge distribution guide](https://developer.atlassian.com/platform/forge/distribute-your-apps/) and [Codegeist rules](https://codegeist2026.devpost.com/rules).
