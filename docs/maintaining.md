# Maintaining EvalSutra

PowerShell-safe commands. Automation fails closed. A person can always take over. Manual path: `workflow_dispatch` on `ci.yml`, `pages.yml`, `release.yml`, and `safety-net.yml`.

`data/safety-net.json` lists the safety-net parts. `scripts/check-safety-net.mjs` fails when the docs or workflows drift from it.

## Run checks locally

```powershell
npm test
node scripts/check-docs.mjs
node scripts/build-docs.mjs --check
node packages/cli/evalsutra.mjs audit
node scripts/check-safety-net.mjs
node scripts/safety-net.mjs publish gate=success versionOnNpm=false
```

## Run a workflow by hand

```powershell
gh workflow run ci.yml --ref main
gh workflow run pages.yml --ref main
gh workflow run safety-net.yml --ref main
gh workflow run release.yml --ref v0.9.2 -f tag=v0.9.2
```

## Switch automation off

Set repository variable `AUTOMERGE_ENABLED=false`:

```powershell
gh variable set AUTOMERGE_ENABLED --body false
```

`scripts/automerge-policy.mjs` then denies every merge. To stop the safety-net jobs too:

```powershell
gh workflow disable safety-net.yml
```

## Merge a held pull request

Required checks must be green. Approving reviews stay at 0. Merge from the GitHub pull request page or:

```powershell
gh pr merge NUMBER --squash
```

## Publish by hand

Publish only after CI gate is green for that commit. Do not republish a version already on npm. `scripts/publish-gate.mjs` enforces both rules in `publish.yml`.

```powershell
node scripts/publish-dry-run.mjs
git tag v0.9.2
git push origin v0.9.2
```

The tag starts `release.yml`, which creates the GitHub Release. If the release was created by a bot and `publish.yml` did not start, publish the release again as the maintainer. The live publish path uses trusted publishing. Do not add a long-lived npm token.

## Roll back a bad release

Never unpublish by script. Never force push. If main is red after a bot merge, the CI red-main job opens a revert pull request. If a human commit turned main red, it opens one issue and leaves the commit. The daily safety-net job repeats the same check. `scripts/safety-net-live.mjs` runs these steps.

To revert a commit yourself:

```powershell
git switch -c revert-bad-change origin/main
git revert --no-edit SHA
git push -u origin revert-bad-change
gh pr create --title "fix: revert bad change" --body "Reverts SHA."
```

If a published version fails the post-publish install check, one issue holds the npm deprecate command:

```powershell
npm deprecate evalsutra@VERSION "reason"
```

## Repair the ruleset

```powershell
node scripts/check-ruleset.mjs
node scripts/check-repo-settings.mjs --live
gh api repos/shahvatsalofficial/evalsutra/rulesets
```

Owner one-time: apply the ruleset with the owner `gh` login after reading `docs/ci.md`. To let the safety net open the revert pull request itself, turn on "Allow GitHub Actions to create and approve pull requests" in the Actions settings. Without it, the safety net pushes the revert branch and links it in the red-main issue.
