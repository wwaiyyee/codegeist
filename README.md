# Genesis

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
