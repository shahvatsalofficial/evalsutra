# CI/CD and release

## Pipeline

Workflows live in `.github/workflows/`. Default permission is `contents: read`. Actions use full commit SHAs.

| Workflow | Runs on | What it does | Required to merge |
|---|---|---|---|
| `ci.yml` tests | push to main, pull request | Ubuntu and Windows × Node 22, 24, 26: tests, validate, doctor, `check:docs`, audit, docs freshness, visual contract | yes, through the single check `CI gate` |
| `visual.yml` | push to main, pull request | Drive logo, favicon, viewport, README light/dark logos, headless screenshots at 390/1440 in light and dark, axe, local link check | yes |
| `ci.yml` tests-macos | push to main, pull request | the same steps on macOS | no: hosted macOS runners have stayed queued until cancelled |
| `quality.yml` | push to main, pull request | syntax check; community and root checks; types export check; offline playbook URL shape; offline-check; claims; FAQ sync; Node permission demo; hostile fuzz; golden benchmark; no-external HTML; SEO/AEO/architecture/compare/brand/ruleset checks; reproducible pack; `doctor --upgrade`; no-egress demo; coverage floor; mutation score; Alpine Node 22; packed tarball smoke test; actionlint; zizmor | yes |
| `security.yml` | push to main, pull request, weekly | gitleaks over the full history with `.gitleaks.toml` (synthetic canaries under `tests/`, `fixtures/`, and `examples/` are allowlisted); dependency review on pull requests (fails on high severity, licence allow-list); OSV-Scanner, which fails a pull request only on vulnerabilities it adds, reports the full scan weekly and skips `fixtures/` because those lockfiles are planted test data | OSV scan is required in ruleset-as-code; live classic protection currently requires Secret scan and Dependency review |
| `dependabot-automerge.yml` | Dependabot pull request | auto-merge only when policy allows | no |
| `pr-title.yml` | pull request | title lint | yes, in ruleset-as-code; applied to live `main` after this release |
| `codeql.yml` | push to main, pull request, weekly | CodeQL for JavaScript and for the workflows | yes |
| `scorecard.yml` | push to main, weekly | OpenSSF Scorecard | no |
| `report-only.yml` | weekly, manual | Live GitHub settings, Scorecard floor, security.txt, Lighthouse phone scores and external links; opens one issue and never fails a pull request | no |
| `ci.yml` diagrams | push to main, pull request | architecture rules and a mermaid-cli render of every diagram | yes, through `CI gate` |
| `ci.yml` pack | push to main, pull request | checks that every security and quality control is still in place, every action is pinned, and the Scorecard floor was not lowered | yes, through `CI gate` |
| `ci.yml` links | push to main, pull request | offline lychee check of internal links and a typo check of README and docs | yes, through `CI gate` |
| `pages.yml` | push to main touching `documents/**`, `assets/**`, or this workflow | deploys this documentation site and sends a report-only IndexNow ping | no |
| `release.yml` | tag `v*` | tag equals version; tests; SBOM; SHA-256; attestation; GitHub Release files | no |
| `publish.yml` | published GitHub release | CI gate check; tag check; tarball smoke test; SBOM; checksums; attestation; npm publish with provenance | no |
| `safety-net.yml` | daily, manual | catch-up dispatch, scheduled red-main check, post-publish install check | no |
| `refresh-data.yml` | weekly, monthly, manual | refreshes public data files, raises the Scorecard floor after a better score, and opens a pull request | no |
| `ci.yml` red-main job | after CI gate on main | one red-main issue, bot-only revert pull request | no |

## How this repo is kept safe

`main` accepts pull requests only. Publish runs only after `CI gate` is green for that commit and the version is not already on npm. Pull requests dry-run `npm publish --dry-run`, the pack file list, and a Pages assemble. If a bot merge leaves `main` with no gate result, the scheduled safety-net job dispatches CI and Pages. If `CI gate` fails on `main`, the CI workflow opens one issue. The daily safety-net job repeats that check. A bot merge can get a revert pull request that still needs a green gate. A human commit is never reverted by script. Never unpublish by script. Never force push. Set `AUTOMERGE_ENABLED=false` to stop auto-merge. Manual commands are in `docs/maintaining.md`.

## How this repo protects itself

- Every change runs tests on Windows and Linux before it can merge.
- CodeQL, a secret scan, dependency review and an OSV scan look for security problems.
- Every action is pinned to a commit, and every job has its own permissions and a time limit.
- Ubuntu-only jobs use harden-runner in block mode, so each job reaches only the hosts on its allow-list. The Scorecard workflow, the Alpine container job and the mixed Windows and Linux jobs are the exceptions.
- OpenSSF Scorecard runs weekly. The target is 8 or more. CI rejects a change that lowers the recorded floor, and a weekly job raises the floor after a better score.
- Every architecture diagram must render before a change can merge.
- Releases ship an SBOM, signed checksums and provenance.
- Internal links and spelling in the docs are checked on every change. External links and Lighthouse scores are reported weekly and never block a merge.
- `scripts/check-workflows.mjs` fails the CI gate if any of these controls is removed.

## Branch protection

`main` accepts changes only through a pull request. The checks marked required above must pass on an up-to-date branch. History is linear, force pushes and deletion are blocked, review conversations must be resolved, and the rules apply to administrators. No approving review is required because there is one maintainer. Secret scanning, push protection and Dependabot alerts are enabled in repository settings.

<!--@diagram:ci-->

## Lessons recorded

| Incident | Cause | Fix |
|---|---|---|
| 0.3.0 npm package: README demo failed outside a clone; audit L4 failed | demo used repo-relative paths; CONTRIBUTING.md and CODE_OF_CONDUCT.md not in `files` | added `demo` command; added files; tests assert both |
| Windows + Node 20 job failed with `Could not find ...tests\*.test.mjs` | PowerShell does not expand globs and Node 20 does not either | `npm test` now runs `node --test`, which discovers files itself |

## Documentation site

`.github/workflows/pages.yml` deploys the generated HTML (`documents/evalsutra/html`) and evidence to GitHub Pages at https://shahvatsalofficial.github.io/evalsutra/ on every push to main that touches `documents/**`, `assets/**`, or the workflow file. Canonical page URLs use the `/html/` path or a clean URL listed in `data/seo.json`. Pages source is set to **GitHub Actions** in repository settings. Always run `node scripts/build-docs.mjs` before committing docs, because the site publishes the committed HTML. The site is a light-first design with an optional dark theme; styles, scripts and figure code live in `documents/site/`. Pages add figures with comment directives such as `<!--@diagram:gate-->`, which stay invisible when the Markdown is read on GitHub.

## Release checklist

1. `npm test` green locally.
2. `node packages/cli/evalsutra.mjs audit` is `PASS`.
3. `node scripts/build-docs.mjs` and `node scripts/build-evidence.mjs` re-run; commit results.
4. Update `CHANGELOG.md`, `package.json` version, `.claude-plugin/plugin.json` version, `CITATION.cff`.
5. Open a pull request; wait for the required checks; squash merge.
6. Tag: `git tag vX.Y.Z && git push origin vX.Y.Z`.
7. `release.yml` builds the offline kit, installs it once, signs `SHA256SUMS` with Sigstore cosign, and creates the GitHub Release with the tarball, file manifest, CycloneDX SBOM, `SHA256SUMS` and `SHA256SUMS.sigstore.json`. See [Offline install](22-offline-install.md).
8. `publish.yml` publishes to npm with trusted publishing and provenance. A GitHub Release created with `GITHUB_TOKEN` does not start that workflow; recreate the release with maintainer credentials if that happens.

A stranger can check a GitHub Release with:

```bash
sha256sum -c SHA256SUMS
gh attestation verify evalsutra-X.Y.Z.tgz --repo shahvatsalofficial/evalsutra
npm audit signatures
```

`npm audit signatures` works only after that version is on npm.

## npm publish (maintainer action)

Published as [`evalsutra`](https://www.npmjs.com/package/evalsutra). The repository contains `.github/workflows/publish.yml`, which publishes with npm **trusted publishing** (OIDC, provenance, no stored token) when a GitHub release is published. Trusted publisher setup on npmjs.com is in place for owner `shahvatsalofficial`, repository `evalsutra`, workflow `publish.yml`. `publish.yml` published `evalsutra@0.5.2`, `evalsutra@0.5.3`, `evalsutra@0.5.4`, `evalsutra@0.6.0`, `evalsutra@0.7.0`, `evalsutra@0.8.0`, `evalsutra@0.8.1`, `evalsutra@0.9.0`, `evalsutra@0.9.1`, and `evalsutra@0.10.0` with provenance. A manual `npm publish` remains a fallback and needs the maintainer's login and two-factor code.

```bash
npm test && node packages/cli/evalsutra.mjs audit   # must be green
npm pack --dry-run                                  # inspect the file list
npm publish --access public
npx -y evalsutra@X.Y.Z doctor                       # verify from a clean folder
```

Verify the published tarball, not just the repo: a clean-folder run of `npx evalsutra demo` and `npx evalsutra audit` found two packaging bugs in 0.3.0 (see Lessons). Prefer npm **trusted publishing** from GitHub Actions (OIDC, provenance) over a long-lived token.

## Versioning

Semantic versioning. 0.x means the CLI and report format may still change; changes are listed in `CHANGELOG.md`. Report `schemaVersion` changes are called out explicitly.

## Hardening backlog

Done: Actions pinned to SHAs, Dependabot, CodeQL, gitleaks, dependency review, OSV-Scanner, PR title lint, OpenSSF Scorecard, actionlint, zizmor, branch protection, coverage floor, mutation score, fuzz tests, SBOM and checksums on the GitHub Release path, and successful npm trusted publishes of `0.5.2`, `0.5.3`, `0.5.4`, `0.6.0`, `0.7.0`, `0.8.0`, `0.8.1`, `0.9.0`, `0.9.1`, and `0.10.0` with provenance. harden-runner block mode, a required diagram render, and a Scorecard floor that only rises are in place. Best Practices passing badge earned as project 18885. Gold is not claimed.
