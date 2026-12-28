# Maintaining EvalSutra

PowerShell-safe commands. Automation fails closed. A person can always take over. Manual path: `workflow_dispatch` on `ci.yml`, `pages.yml`, `release.yml`, and `safety-net.yml`.

## Run checks locally

```powershell
npm test
node scripts/check-docs.mjs
node scripts/build-docs.mjs --check
node packages/cli/evalsutra.mjs audit
node scripts/safety-net.mjs publish '{"gate":"success","versionOnNpm":false}'
```

## Switch automation off

Set repository variable `AUTOMERGE_ENABLED=false`. Then:

```powershell
node scripts/automerge-policy.mjs --decide
```

`scripts/safety-net.mjs` and `scripts/automerge-policy.mjs` are the decision scripts named here.

## Merge a held pull request

Required checks must be green. Approving reviews stay at 0. Merge from the GitHub pull request page or:

```powershell
gh pr merge NUMBER --squash
```

## Publish by hand

Publish only after CI gate is green for that commit. Do not republish a version already on npm.

```powershell
npm publish --dry-run
```

The live publish path is `.github/workflows/publish.yml` with trusted publishing. Do not add a long-lived npm token.

## Roll back a bad release

Never unpublish by script. Never force push. If main is red after a bot merge, open a revert pull request. If a human commit turned main red, open one issue and leave the commit.

```powershell
gh api repos/shahvatsalofficial/evalsutra/commits/main
```

If a published version fails the post-publish install check, open one issue that holds the npm deprecate command.

## Repair the ruleset

```powershell
node scripts/check-ruleset.mjs
node scripts/check-repo-settings.mjs --live --strict
```

Owner one-time: apply the ruleset with the owner `gh` login after reading `docs/ci.md`.
