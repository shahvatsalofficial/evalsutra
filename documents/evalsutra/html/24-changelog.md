# Changelog

This page is generated from `CHANGELOG.md`. Current package version: **0.10.0**.

## Unreleased

- Serve the Google Search Console HTML file from the Pages root. Bing is imported from the verified Google property, so `verification.bing` stays empty.
- Record that `publish.yml` published `evalsutra@0.10.0` with provenance.
- Raise the OpenSSF Scorecard floor to 7.3. CI rejects a change that lowers the floor, and a weekly `refresh-data.yml` job raises it after a better public score. Gold is not claimed.
- Switch every harden-runner job to block mode with an allow-list of hosts. `scripts/check-workflows.mjs` enforces it.
- Move the diagram render into `ci.yml` so `CI gate` requires it before a merge.

## 0.10.0 (2026-12-29)

- Fixed: `evalsutra scan --history` failed on large repositories. It now reads the history in slices.
- Fixed: the Pages content security policy blocked the web manifest. The home page heading order is corrected.
- Refresh `examples/output/report.json` so the shipped sample report passes `evalsutra verify-report`.
- Let `scripts/build-evidence.mjs` run tests in batches with `--batch i/n` and `--from-batches`.
- Add a website data pack: `data/gaps.json` with quoted sources and issue links, five flows in `flows/` as SVG and numbered text, `data/scenarios.json` with runnable use cases, and `data/site/index.json`. README and a new flows and gaps page show the same content.
- Complete the quality pack: job-level permissions, timeouts and concurrency on every workflow, a high-severity dependency review with a licence allow-list, an offline lychee link check, a typo check, and a plain-language "How this repo protects itself" section.
- Rebuild the comparison from dated, sourced facts in `data/compare.json`: benchmark result, licence, package size, offline use, last release, supported OS and features. The compare page adds a phone summary, JSON and CSV downloads and a reproduce box. A monthly workflow refreshes the facts and starts CI on its pull request.
- Generate architecture diagrams from the code layout, enforce dependency rules in CI, render every Mermaid diagram with mermaid-cli, and add zoomable diagrams and decision record links to the architecture page.
- Add per-page share images, clean URLs, a generated sitemap and 404 page, structured data that matches the visible text, an IndexNow ping after each Pages deploy, a report-only Lighthouse check, and Sutra family links. FAQ answers on Pages are now generated from `docs/faq.json`.
- Generate `llms.txt` and `llms-full.txt` from data files, add a Markdown mirror for every Pages page, a key facts block, documented AI crawler rules, MCP Registry metadata, and a monthly local AI visibility score.
- Add generated share cards, a launch kit with a text lint, a listings plan, a demo GIF, a trending watchlist, weekly growth numbers on a new Pages page, and an opt-in plain-text "Checked with EvalSutra" badge.
- Add a hands-off safety net: publish only after CI gate, catch-up dispatch, one red-main issue, bot-only revert pull request, post-publish install check, and a manual path in `docs/maintaining.md`. Red-main handling runs after CI gate on `main` and on the daily schedule.
- Add a benchmarks Pages page generated only from `benchmarks/results.json`. Two known-answer runs keep the same counts. `scripts/check-benchmarks.mjs` fails if a page number drifts from that file.
- Add `pages.json`, generated CLI/report reference, skills catalog tables, and a changelog Pages page. `scripts/check-pages.mjs` fails if a listed page is missing, a CLI command or skill is absent, or the changelog page lacks the package version.
- Record that OpenSSF Best Practices project 18885 earned the passing badge on 2026-12-28, and that `publish.yml` published `evalsutra@0.9.1` with provenance. Gold is not claimed.

## 0.9.1 (2026-12-28)

- Register EvalSutra on OpenSSF Best Practices as project 18885. README and Security at a glance show the real in-progress badge. Passing is not claimed: the warning-flags criterion stays open until this linter is on `main`.
- Add first-party `scripts/check-lint.mjs` with planted-bad and clean tests. CI runs it on every pull request. Site scripts now use `const`/`let`.
- Public docs now record that tag `v0.9.0` signed `SHA256SUMS` with Sigstore, that `publish.yml` published `evalsutra@0.9.0` with provenance, and that the README and security glance attestation example use the 0.9.0 tarball.
- OpenSSF Gold is not claimed.

## 0.9.0 (2026-12-24)

- Offline kit for releases: tarball, per-file manifest, CycloneDX SBOM and `SHA256SUMS`.
- `release.yml` signs `SHA256SUMS` with Sigstore cosign (keyless). README and SECURITY.md print the certificate identity, issuer and verify command. The signing step first runs at this tag.
- Changed: `verify-install` now checks every installed file against `install-manifest.sha256` inside the package, or a trusted copy with `--manifest`. It names changed, missing, extra and symlinked files and exits 1 (was 4). With no manifest, such as in a source checkout, it now exits 1 instead of reporting success.
- Removed: the `SHA256SUMS.sig` plus `release.pub` check inside `verify-install`, which trusted a key found in the folder being checked. `evalsutra verify` is unchanged.
- CI: kit install and tamper check (networking disabled on Linux), and a two-clean-copies byte comparison of the tarball, both required by the CI gate.
- Fixed: `offline-kit.mjs` failed to start npm on Windows.
- Security programme: a "Security at a glance" page with a proof link for every item, support and deprecation policy, CVE path, SLSA Build Level 2 with what is missing for Level 3, and README badges for CodeQL and OpenSSF Scorecard. No OpenSSF Best Practices badge is shown; `.bestpractices.json` holds draft answers for registration.
- Fixed: `/.well-known/security.txt` returned 404 on Pages because the upload step dropped hidden folders.
- New offline checks with planted-bad tests: pinned actions, Scorecard floor (recorded result), security promises. Live Scorecard, security.txt and registry reads are report-only in the weekly workflow.
- Workflows: write permissions moved to job level, the packed tarball runs through `npm exec --offline`, browser-test tools install from a lockfile, and this release attaches a provenance `.intoto.jsonl` file.
- Property-based tests (`fuzz/`, fast-check as a locked CI-only tool). CodeQL findings in test regexes and one double-unescape in `check-seo` are fixed. No runtime dependency added.
- Docs builder no longer rewrites absolute `https://.../*.md` proof links to `.html` (those GitHub blob URLs were 404s). Local relative docs still become `.html`.
- Fixed: git history scan buffer raised so a full clone still scans.
- Golden demo report `0.9.0` is in `fixtures/reports/`.
- Replay stays the default. Signatures of reports stay Ed25519. Sigstore covers release `SHA256SUMS` only. OpenSSF Gold is not claimed.

## 0.8.1 (2026-12-23)

- Brand kit and Pages brand tasks: 67 Drive files including `brand-kit.html`, `/brand/` page with downloads and WCAG contrast numbers, inline SVG header logo, `favicon.svg`, Mix header versus reading-area lockups, HTML report logo and data-URI favicon, brand zip, and planted-bad brand checks.
- Public docs now record that npm trusted publishing published `evalsutra@0.8.1` with provenance.
- Replay stays the default. Signatures stay Ed25519. OpenSSF Gold is not claimed.

## 0.8.0 (2026-12-23)

- Public docs now record that npm trusted publishing published `evalsutra@0.8.0` with provenance. Golden demo report `0.8.0` is in `fixtures/reports/`. Compare page and CSV are generated from `data/compare.json`.
- Remaining Open Contribution work in one release: Pages playground and search, mobile bottom nav, real Pages root, HTML report summary/charts/filters/drill-down, `doctor --upgrade` against golden reports from 0.3.0 through 0.7.0, Drive brand kit files, web manifest, architecture diagrams and ADRs, compare data, FAQ answer pages, SEO/AEO checks, ruleset-as-code, Dependabot automerge policy, OSV scan, PR title lint, report-only live settings checks, reproducible pack check.
- OSV-Scanner skips `fixtures/` because those lockfiles are planted test data, not product dependencies. Report-only issue updates run through `scripts/report-only-issue.mjs` so workflow lint stays clean. Dependabot automerge checks `pull_request.user.login` instead of spoofable `github.actor`.
- The 10,000-file secret-scan test now asserts file count and a clean result. Duration stays report-only on shared CI runners.
- Playground grader no longer assigns unused initial `status` and `reason` values.
- Replay stays the default. Playground grades a documented assertion subset. Signatures stay Ed25519. OpenSSF Gold, CII, Scorecard 8, Search Console tokens, and third-party listings are not claimed.
- Public docs now record that npm trusted publishing published `evalsutra@0.7.0` with provenance.

## 0.7.0 (2026-12-22)

- Leftover Open Contribution work: offline proof (`offline-check`), Node permission demo, hostile fuzz, golden benchmark, `verify-install`, offline kit script, `docs`, `explain`, `support-bundle`, shell completion, atomic report writes that refuse silent overwrite, environment block outside the digest, threat model, brand page, Mix/Auto themes, FAQ from `docs/faq.json`, compare page, security-at-a-glance, stability contract, sitemap/robots/security.txt, claims and FAQ sync checks.
- CodeQL action pins move to 4.39.7 and attest-build-provenance to 4.2.2.
- Replay stays the default. `GO_CANDIDATE` is not deployment approval. Live IDE discovery stays unverified. Signatures stay Ed25519. OpenSSF Gold is not claimed.
- Public docs now record that npm trusted publishing published `evalsutra@0.6.0` with provenance.

## 0.6.0 (2026-12-21)

- Epic C and Epic D land in one release: signed offline intel bundle, MCP/skill scan, 150+ secret rules with fingerprints only, dependency and exposure checks, sandbox doctor, security pack, standards map, leak playbooks, opt-in command runner, importers, exporters, reliability metrics, extra assertions, case-from-trace, policy v2, GitHub Action, Ed25519 signatures, baselines, judge calibration, cost budgets, public API, read-only MCP server, review labels, and scenario templates.
- Replay stays the default. Live command execution needs `--consent` and a sandbox verdict. Intel network update needs `--network`. Secret values are never printed.
- Honest limits: live IDE skill discovery is still unverified; signatures are Ed25519, not Sigstore keyless; `GO_CANDIDATE` is not deployment approval. OpenSSF Gold is not claimed.
- Public docs now match 0.6.0: 32 assertion types, 104 known-answer cases, full command list, and the S4 opt-in carve-out. Coverage and mutation jobs run the serial test suite.
- GitHub Action runs the checked-out CLI from `GITHUB_ACTION_PATH` instead of unpinned `npx`. MCP refuses `..` path segments. Exposure coverage table marks a stack tested only when its fixture hits all three rules.
- Dependency fixture lockfile uses patched `lodash@4.18.1`. The PyPI fixture pins `requests==2.34.2`. Gitleaks allowlists synthetic canaries under `tests/`, `fixtures/`, and `examples/`.
- Secret scan skips clean files faster so the 10k-file check stays under 2 seconds on Windows Node 22. Git history scan sets `safe.directory` for Alpine containers. CodeQL findings in scan, intel update, and unused imports are fixed. Playbook link checks stay offline.
- `intel update --network` downloads the signed bundle files and writes them only after the signature and checksum verify.
- Intel footer says `1 day old` when the bundle age is one day.

## 0.5.4 (2026-12-21)

- Pages and HTML reports use the Drive amber brand kit: paper `#FDF9EF`, ink `#1D1608`, ochre `#8A5300`, amber `#B56C00`, glow `#FFC94D`. The old indigo and teal palette is gone.
- Closed the ten seeded good-first issues: FAQ, schema docs, validate tests, pack smoke, path test, check-docs guards, handbook setup, and a single CHANGELOG Unreleased heading.

## 0.5.3 (2026-12-21)

- Public docs now record that npm trusted publishing succeeded for `evalsutra@0.5.2` with provenance. STATUS, roadmap, CI/CD, FAQ, GOVERNANCE, and agent release notes match that fact.

## 0.5.2 (2026-12-20)

- JSON Schema files for suite, observations, trace, report, capsule, and policy. `evalsutra validate` checks them.
- Empty `adapters/`, `integrations/`, `templates/`, and `workflows/` folders removed. Roadmap still lists those features as planned.
- CONTRIBUTING, GOVERNANCE, issue forms, labels, and ten seeded good-first-issue notes.
- Coverage floor (lines 90%, branches 80%) and in-repo mutation score on `evaluate.mjs` and `trace.mjs`. Fuzz tests for regex and hostile input. CLI path tests for spaces, Unicode, and long folders.
- Publish workflow checks tag equals version, smoke-tests the tarball, writes a CycloneDX SBOM and SHA-256 sums, and attests the tarball. GitHub Release artifacts are built from the tag.
- README and Pages show the Drive horizontal logos. npm `bin` path no longer uses a `./` prefix.
- Release tag checks ignore pull-request ref names. Workflow tag values go through environment variables. Dark-theme brand logos keep an accessible name.

## 0.5.1 (2026-12-20)

- Regex guard rejects nested quantified groups and nested quantified alternation, including `^((a+))+$` and `^((a|aa))+$`.
- An active waiver leaves the case `fail` in the counts, but that fail no longer lowers `passRate` or `criticalFailures`. `run` and `gate` agree on a waived critical fail.
- Malformed traces exit 4.
- Docs site canonical URLs use `/html/`. `llms.txt` lists FAQ and the other public pages. Functional specification matches the waiver and `minPassRate` gate.

## 0.5.0 (2026-12-20)

Breaking CLI and scoring changes. `scoringVersion` is now `scoring-v3`.

- Regex guard rejects quantified alternation and counted repeats above 20, including `^(a|aa)+$`, `^(a|a)*$`, and `^(a?){30}a{30}$`.
- Gate: a critical fail is always `NO_GO`. Other failures use `minPassRate` (default 1), optional `maxFailures`, per-tag thresholds, and waivers with expiry. `run` prints the gate reason on the first line.
- Unlabelled evidence and a skipped critical case return `REVIEW`.
- `compare` treats pass to error, inconclusive, not_supported, skipped, or missing as lost evidence and returns `FAIL`. It also compares `scoringVersion`, suite digest, schema version, and the critical-case set.
- Secret redaction covers Stripe, Slack, Google, JWT, npm, Hugging Face, database URLs with passwords, Azure `AccountKey`, AWS secrets, GCP `private_key_id`, Twilio, and SendGrid, in addition to the previous patterns.
- Malformed suite cases and trace events return validation errors instead of a TypeError. JSON reads are capped at 2 MB and depth 32. Invalid evidence exits 4.
- Tool names match case-insensitively and after prefixes such as `mcp__db__`.
- Trace analysis flags more success phrases, ignores negated claims, flags a success claim after any failed call, and detects A-B-A-B loops.
- `gate`, `compare`, and `report` recompute `reportDigest`. New command: `verify-report`.
- `repro verify` fails on extra or unlisted files and prints `INTEGRITY ONLY, NOT AUTHENTICATED`. Optional `--expect-digest`.
- CLI parser rejects unknown flags, accepts `--flag=value`, and no longer falls back to `examples/` when a required path is missing.
- JUnit failures include the reason, properties, system-out, and stripped invalid XML characters. Markdown escapes pipes, backticks, HTML, and newlines.
- `pass-at-k` is a CLI command. `npm run check:docs` fails when STATUS, README, CHANGELOG, or install scripts drift.
- README and GitHub Pages use the Drive amber brand kit. Install scripts require Node.js 22+.
- `compare --allow-lost-evidence` can relax lost-evidence FAIL. CLI output redacts known secret formats. Trace corpus of 200 synthetic traces is measured by `npm run check:trace-corpus`.
- Visual contract CI takes headless screenshots at 390 px and 1440 px in light and dark, runs axe, and checks local links.

## 0.4.0 (2026-11-16)
- **Breaking:** minimum Node.js is now 22 (`engines`). Node 20 reached end of life in April 2026.
- CI matrix now Node 22, 24 and 26 on Ubuntu, Windows, macOS; Actions upgraded to checkout v7.0.1, setup-node v7.1.0, upload-artifact v7.0.2 and pinned to commit SHAs; `persist-credentials: false`.
- Added `.github/workflows/publish.yml` (npm trusted publishing with provenance on release; needs one-time npm setup) and Dependabot for Actions.
- Docs updated for supported Node versions and release process.

## 0.3.1 (2026-11-07)
- Fixed: published 0.3.0 package failed audit check L4 (CONTRIBUTING.md and CODE_OF_CONDUCT.md were missing from `files`); SUPPORT.md also added.
- Added `evalsutra demo [--bad]`: runs the bundled demo from any folder. README quick start used repo-relative paths that failed under npx.
- Docs, README, llms.txt now use `npx evalsutra` (npm package published as 0.3.0).
- Tests: demo from a foreign working directory; package `files` completeness.

## 0.3.0 (2026-11-07)
- Added `evalsutra audit`: 29-check self-audit with Markdown, HTML and JSON reports (grader accuracy on 36 known answers, evidence rules, reproducibility, security, skills, legal).
- Reports now use a shared accessible design system (light/dark, no script, status as text plus symbol); HTML report shows provenance and confidence interval.
- Added documentation set in documents/evalsutra/ (13 Markdown pages with generated styled HTML) and generated evidence (test run, sample reports, audit).
- Added NOTICE, THIRD_PARTY_NOTICES.md, CITATION.cff, SUPPORT.md, llms.txt, .gitattributes; rewrote README and SECURITY.md.
- Fixed: case ids such as "constructor" no longer read inherited object members; `init` no longer leaves a half-written folder; `trace analyze` requires --input; removed a hard-coded doctor field.
- CI: Node 24 added, audit and docs-freshness steps added, audit report uploaded as artifact.
- Fixed CI: `npm test` now uses `node --test` (glob failed on Windows + Node 20).

## 0.2.0
- Added assertions normalized_equals, regex, json_has_keys; statuses error/skipped/not_supported with reason codes.
- Added evidence source types; weak sources cannot prove a pass.
- Added Wilson CI, paired sign test, compare verdicts, `gate`, `report`, `trace analyze`, `repro export/verify`, `list-skills`, `matrix`, `init`, `uninstall`.
- Installer now installs all 18 skills with dry-run, lock file and symlink guard.
- HTML and JUnit reporters; digests and provenance in reports.
- Exit codes: 0 ok, 1 error, 2 NO_GO/FAIL, 3 REVIEW/INCONCLUSIVE, 4 invalid evidence.

## 0.1.0
- Starter: offline replay evaluator, Prime skill installer.
