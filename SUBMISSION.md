# Genesis · Apps for Software Teams

## Project description

A release can look ready while a missing recovery plan or untested dependency is buried in Jira. Genesis brings four perspectives to the same release inside the Jira project. Each report connects findings to visible work items and explains why the release needs attention. People retain the decision.

A project administrator can verify a correction and test up to three proposed investigation configurations against fixed synthetic scenarios. A candidate has to beat the current configuration on development cases, pass separate held-out checks and receive human approval. Earlier approved configurations remain available for rollback. This is configuration evolution inspired by Petri and a Sentinel-style committee. It does not retrain model weights.

## Built on Forge

Genesis uses a Jira project page with Custom UI, Atlassian design tokens and Forge Bridge. Resolvers check project permissions and fetch visible release issues through Jira REST as the current user. Forge Async Events process each assessment stage and benchmark case. Forge KVS stores the evidence snapshot, scores, corrections, configuration history and approvals. Gemini generates structured responses. Deterministic TypeScript checks decide whether a proposed change is eligible for human approval.

## Demo storyboard · target 3 minutes 45 seconds

1. Open Genesis in the demo project. Explain why recovery and regression readiness matter. Show the two explicitly synthetic Jira issues and their release.
2. Show the evidence boundary, optional question and one-time confirmation. Open the actual report in History. Explain why REVIEW_REQUIRED follows from the visible evidence. Show the citations, uncertainties and role-level token usage.
3. Show the verified correction. The requirement to verify recovery is explicit, while the recovery outcome remains uncertain. Open Evolution lab and show the actual experiment, including any failed gates.
4. Show the unchanged active version if the trial fails. Only demonstrate activation and rollback from an eligible and authorized trial. Explain that synthetic metrics do not establish real-world impact.

## Judge setup and remaining release work

Follow [Forge distribution instructions](https://developer.atlassian.com/platform/forge/distribute-your-apps/). A contributor development installation does not provide an external judge link. Configure a separate encrypted production key and bounded billing, deploy the reviewed app to production only with approval, enable external sharing for Jira, obtain the installation link and verify it on another eligible site.

A Jira administrator installs the app. Open a software space with Releases enabled and add Genesis to its navigation. Create a synthetic version and assign sample tasks using Fix versions. Browse permission is needed for assessment and project administration for Evolution lab. Use sample data suitable for Google processing.

Before [Devpost submission](https://codegeist2026.devpost.com/rules), confirm personal eligibility, ownership, third-party permissions, required account identifiers and installation access. Record actual footage under five minutes, upload publicly to YouTube, add screenshots, description and testing instructions in English, verify links and retain the submission receipt. The deadline is December 23, 2026 at 04:00 MYT. No submission has been made.


## Judge walkthrough

1. Use a disposable Jira Software project with Releases enabled. Create an unreleased version named Sandbox. Assign one unfinished task about a payment migration with no tested recovery procedure and one completed task about a successful regression test to that version. Both tasks must be visible to the tester.
2. Open Genesis, choose Sandbox and check that both issues appear. Review the disclosure and confirm only synthetic evidence. Analyze once. History reopens the saved report. Check the issue links, outstanding risks and assessment version. Generated findings can vary.
3. If a finding is inaccurate, submit a specific correction supported by the issue. A project administrator must verify it. Do not invent a correction to trigger evaluation.
4. With a verified correction and available inference allowance, open Evolution lab and generate three candidates once. Waiting time depends on Forge scheduling and the model provider. Return to the lab to check progress. Compare development and held-out scores separately. A dash means there is no score. A failed development evaluation skips verification.
5. In Stats, switch the metric and select a bar to inspect the corresponding node. Check that a rejected candidate has no approval button. Only a project administrator may activate an eligible configuration. Activation affects future assessments in this project. Rollback requires a reason.

## Recording script

- **0:00–0:35** Show the synthetic release. “A completed regression test tells us one thing. Can the team recover if a migration fails? Genesis helps the release owner check what the Jira evidence actually supports.”
- **0:35–1:30** Show preview and the saved report. “The reviewer sees exactly which issues enter the assessment. Four stages examine risks, challenge assumptions, explore scenarios and summarize the decision. Each finding links back to its source.”
- **1:30–2:05** Show the reviewed correction. “A requirement for a recovery plan is different from proof that recovery works. A reviewer can correct that distinction without sending the correction text to the model.”
- **2:05–3:15** Show the actual batch in Tree, Compare and Stats. “These three branches explored different instructions from the same starting point. Each is scored against the same parent outputs. The second test set is reserved for candidates that clear the first checks.” Read the observed scores and decision from the screen.
- **3:15–3:45** Show the active version and audit trail. “A higher score on one metric cannot silently change the next assessment. A project administrator chooses among eligible prompts. Prior approved versions remain available for rollback.”

Frame only the app content. Exclude account identifiers, browser tabs, keys, private projects and unrelated notifications. Use actual recordings and label any time cuts.
