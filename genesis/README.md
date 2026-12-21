# Forge Hello World

This project contains a Forge app written in Javascript that displays `Hello World!` in a Jira project page. 

See [developer.atlassian.com/platform/forge/](https://developer.atlassian.com/platform/forge) for documentation and tutorials explaining Forge.

## Requirements

See [Set up Forge](https://developer.atlassian.com/platform/forge/set-up-forge/) for instructions to get set up.

## Quick start

From the repository root, run each command after the previous one succeeds.

```sh
cd genesis
npm ci
npm ci --prefix static/hello-world
npm run build --prefix static/hello-world
forge lint
forge deploy --environment development
forge install --environment development --product jira --site YOUR-SITE.atlassian.net
```

Replace the example hostname with your Jira Cloud site. Rebuild after editing
`static/hello-world/src/`. The frontend uses its own `.npmrc` because Forge
Bridge and React Scripts have conflicting TypeScript peer requirements.
### Notes
- Use the `forge deploy` command when you want to persist code changes.
- Use the `forge install` command when you want to install the app on a new site.
- Once the app is installed on a site, the site picks up the new app changes you deploy without needing to rerun the install command.

## Support

See [Get help](https://developer.atlassian.com/platform/forge/get-help/) for how to get help and provide feedback.

