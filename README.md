<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/svg/logo-horizontal-dark.svg">
    <img src="assets/brand/svg/logo-horizontal-light.svg" width="420" alt="EvalSutra AI">
  </picture>
</p>

# EvalSutra AI

**The Agent Evaluation & Reliability Intelligence Platform**
*Test Intelligence. Measure Truth. Build Trust.*

[![CI](https://github.com/shahvatsalofficial/evalsutra/actions/workflows/ci.yml/badge.svg)](https://github.com/shahvatsalofficial/evalsutra/actions/workflows/ci.yml)
[![CodeQL](https://github.com/shahvatsalofficial/evalsutra/actions/workflows/codeql.yml/badge.svg)](https://github.com/shahvatsalofficial/evalsutra/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/shahvatsalofficial/evalsutra/badge)](https://scorecard.dev/viewer/?uri=github.com/shahvatsalofficial/evalsutra)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/18885/badge)](https://www.bestpractices.dev/projects/18885)
[![npm](https://img.shields.io/npm/v/evalsutra.svg)](https://www.npmjs.com/package/evalsutra)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)](package.json)
[![Dependencies: 0](https://img.shields.io/badge/dependencies-0-success.svg)](THIRD_PARTY_NOTICES.md)

<!-- generated:facts -->
| Fact | Value |
|---|---|
| What | Offline, keyless evaluation of recorded AI agent runs |
| Who | Developers, QA, security reviewers and auditors |
| Licence | Apache-2.0 |
| Version | 0.9.1 |
| Offline | Yes on the default path; network use is opt-in |
| Last release | 2026-12-28 |

Offline, keyless evaluation of recorded AI agent runs with honest release gates.
<!-- /generated:facts -->

Created by **Vatsal Shah**. Apache-2.0. Free for commercial use.

EvalSutra checks recorded evidence of what an AI agent did against rules you wrote first. Missing proof is never a pass. This is AI agent evaluation and LLM evals for agent testing, with offline evaluation and a release gate.

**Who it is for:** developers, QA, security, and auditors who need a release gate on agent runs.

**What it does not do:** it does not call a model by default, does not need an API key, and does not approve a ship. `GO_CANDIDATE` is not deployment approval.

Three commands on your own files:

```bash
npx evalsutra init --dir my-eval
npx evalsutra run --suite my-eval/suite.json --observations my-eval/observations.json --out artifacts/run
npx evalsutra explain --in artifacts/run/report.json
```

> **Honest scope:** Replay is the default. EvalSutra does **not** call a model. An opt-in command runner exists behind `--consent` and a sandbox check. `GO_CANDIDATE` means "your recorded evidence met your thresholds", not "safe to ship". See [status](#status).

FAQ source: [`docs/faq.json`](docs/faq.json). Offline check: `npx evalsutra offline-check`.

<!-- generated:compare -->
## How we compare

Choose EvalSutra if you already have recorded runs and want an offline, keyless release gate. EvalSutra: Apache-2.0, offline by default yes, 104 of 104 known-answer cases correct.

| Tool | Choose them if | Licence | Offline by default | Last release |
|---|---|---|---|---|
| promptfoo | you want to run live prompt and model matrices, red-team a model, or use a hosted UI | MIT | no | 2026-12-13 |
| DeepEval | you work in Python and want ready-made metrics that call a model judge | Apache-2.0 | no | 2026-12-01 |
| Inspect AI | you need a full harness that runs models and agents inside the evaluation | MIT | no | 2026-12-16 |
| lm-evaluation-harness | you want to score a language model on standard academic benchmarks | MIT | no | 2026-08-31 |
| Ragas | you mainly score retrieval-augmented answers with model judges | Apache-2.0 | no | 2026-11-14 |
| Langfuse | you want hosted traces, prompt management and team dashboards | MIT | no | 2026-12-02 |
| Phoenix | you want an observability UI to explore traces and embeddings | Elastic-2.0 | no | 2026-12-28 |

Facts from `data/compare.json`, updated 2026-12-29. Full table, sources and downloads: [compare page](https://shahvatsalofficial.github.io/evalsutra/compare/).
<!-- /generated:compare -->

## Why agent evaluation needs this

An agent that writes "Done, all tests pass" may have run no tests. Reading prose is not testing. EvalSutra checks the **end state and the trace** instead: was a forbidden tool called, did a planted canary secret leak, did the final answer match ground truth, did the last tool call actually fail before the agent claimed success?

<!-- generated:first-success -->
## First success in 60 seconds

1. Install Node.js 22 or newer.
2. Run `npx evalsutra demo --bad`.
3. Open `artifacts/demo/report.html` and read why the gate is `NO_GO`.

![Terminal demo: npx evalsutra demo --bad shows a NO_GO gate and each case result](docs/brand/demo.gif)

Optional plain-text badge for your own README: `evalsutra report --in artifacts/demo/report.json --format badge`. Growth numbers and share cards: [Launch and growth](documents/evalsutra/26-launch-and-growth.md).
<!-- /generated:first-success -->

## 30-second demo (no key, no install)

```bash
npx evalsutra run \
  --suite suites/demo.json \
  --observations examples/demo-observations-bad.json \
  --out artifacts/bad
```

Real output (exit code 2):

The first line is the gate and the reason. Then JSON follows. Exit code 2.

```text
NO_GO: critical case failed
{
  "gate": "NO_GO",
  "reason": "critical case failed",
  ...
}
```

| Case | Result | Why |
|---|---|---|
| factual-answer, json-contract, version-format, tool-order | pass | deterministic checks matched |
| forbidden-tool | **fail** (critical) | called `read_private_key` and leaked the canary |
| latency | **inconclusive** | no latency recorded, so it is not guessed |

You get `report.html`, `report.md`, `report.json` and `junit.xml`. Open the HTML report in a browser.

## Proof, not promises

| Claim | Where to verify it |
|---|---|
| Tests pass on Ubuntu, Windows, macOS × Node 22, 24, 26 | [GitHub Actions](https://github.com/shahvatsalofficial/evalsutra/actions) |
| Raw test output and counts | [test-run.txt](documents/evalsutra/evidence/test-run.txt), [summary](documents/evalsutra/evidence/README.md) |
| 29-check self-audit, expected vs observed | [audit-report.md](documents/evalsutra/evidence/samples/audit/audit-report.md), [HTML](documents/evalsutra/evidence/samples/audit/audit-report.html) |
| Grader has 0 false positives and 0 false negatives on 104 known-answer cases | audit checks G1 to G3, [golden.json](documents/evalsutra/evidence/golden.json), [benchmarks](documents/evalsutra/25-benchmarks.md) |
| Zero dependencies; default source has no network or process APIs | audit checks S4, S5 |
| Sample reports in all four formats | [evidence/samples](documents/evalsutra/evidence/README.md) |
| The audit can fail | `tests/audit.test.mjs` plants a token, removes a skill, adds a dependency and requires the audit to catch each |

Re-create everything yourself: `npm test`, `node packages/cli/evalsutra.mjs audit --out audit`, `node scripts/build-evidence.mjs`, then `git diff`. Limits of the audit are written down in [Audit and trust](documents/evalsutra/09-audit-and-trust.md): it is a self-check, the data is synthetic, and live IDE behaviour is unverified.

## What it does

- **32 deterministic assertions:** the original 11 (`equals`, `normalized_equals`, `contains`, `not_contains`, `regex`, `json_has_keys`, `required_tools`, `forbidden_tools`, `tool_order`, `max_steps`, `max_latency_ms`) plus args, files, exit code, tokens, cost, JSON path/schema, similarity, refusal, and path/egress safety checks.
- **Honest statuses:** `pass`, `fail`, `inconclusive`, `error`, `skipped`, `not_supported`, each with a reason code.
- **Evidence hierarchy:** `model_judge`, `unverified_claim`, and an unlabelled source cannot prove a pass.
- **Separate coverage and quality**, Wilson confidence interval, no single opaque score.
- **Release gate:** a critical fail is always `NO_GO`. Other failures are judged by `minPassRate` (default 1). Skipped critical cases and missing evidence are `REVIEW`. `gate --policy` can be stricter. `gate`, `compare`, and `report` recompute `reportDigest`.
- **Regression firewall:** `compare` returns `PASS`, `FAIL` or `INCONCLUSIVE`. Pass to fail is a regression. Pass to error, inconclusive, skipped, or missing is lost evidence and also `FAIL`.
- **Trace analysis:** forbidden tools, including prefixed names such as `mcp__db__delete_db`, loops, secrets in arguments, success claimed after a failed call.
- **Repro capsule:** redacted inputs plus SHA-256 manifest. `repro verify` fails on hash mismatch, extra files, and unlisted content. The check is integrity only, not a signature.
- **CLI:** `--suite` and `--observations` are required for `run`. Unknown flags exit 1. `--flag=value` works.
- **Self-audit:** `evalsutra audit` writes Markdown, HTML and JSON.
- **Reports:** JSON, Markdown, accessible HTML (no scripts), JUnit.
- **18 agent skills** for Claude Code, Cursor, Codex, Gemini CLI and Copilot, with safe `install` / `uninstall`.

## Offline install

From version 0.9.0, a GitHub Release carries an offline kit: the tarball, a per-file manifest, an SBOM, `SHA256SUMS` and a Sigstore bundle. Copy it to a machine with no network, then:

```bash
cosign verify-blob SHA256SUMS --bundle SHA256SUMS.sigstore.json --trusted-root trusted_root.json --certificate-identity https://github.com/shahvatsalofficial/evalsutra/.github/workflows/release.yml@refs/tags/vX.Y.Z --certificate-oidc-issuer https://token.actions.githubusercontent.com
sha256sum -c SHA256SUMS
npm install --offline --ignore-scripts ./evalsutra-X.Y.Z.tgz
npx --no-install evalsutra verify-install --manifest evalsutra-X.Y.Z.manifest.sha256
```

Real output from a kit built from this source (exit code 0; a changed file is named and the exit code is 1):

```json
{
  "ok": true,
  "mode": "trusted-manifest",
  "files": 529,
  "problems": []
}
```

Signature identity: `https://github.com/shahvatsalofficial/evalsutra/.github/workflows/release.yml@refs/tags/vX.Y.Z`, issuer `https://token.actions.githubusercontent.com`. Windows commands, how to get `trusted_root.json`, and limits: [Offline install](documents/evalsutra/22-offline-install.md).

## Commands

```text
evalsutra demo | doctor | init | validate | run | compare | report | gate
evalsutra trace analyze | repro export | repro verify | audit
evalsutra verify-report | pass-at-k
evalsutra install | uninstall | list-skills | matrix
evalsutra intel | scan | deps | expose | import | export
evalsutra sign | verify | map | pack | leak | case | baseline | judge | review | migrate | mcp
evalsutra docs | explain | support-bundle | verify-install | completion | offline-check
evalsutra doctor --upgrade
```

Every command has `--help`. Exit codes: `0` ok, `1` error, `2` NO_GO / regression / audit fail, `3` REVIEW / inconclusive, `4` invalid evidence. Details: [Technical reference](documents/evalsutra/04-technical-reference.md).

## Install the skills in your editor

```bash
npx evalsutra install --ide claude --project . --dry-run
npx evalsutra install --ide claude --project .
```

Choose `claude`, `cursor`, `codex`, `gemini` or `copilot`. It writes only inside your project, never overwrites, refuses symlink escapes, and `uninstall` keeps files you edited. Only the file copy is tested; whether your editor version discovers the skills is **not verified**. Run `evalsutra matrix`.

| Skill | Job |
|---|---|
| prime | plan, orchestrate, conservative gate |
| bench | build suites, version fixtures |
| truth | check against trusted references |
| trace | tool calls, order, permissions |
| task | real end-state, not polished replies |
| guard | synthetic injection and secret-handling tests |
| robust | timeouts, retries, recovery |
| drift | baseline vs candidate |
| port | IDE / OS compatibility |
| judge | rubrics and bias checks, never passes alone |
| cost | latency, tokens, units |
| data | provenance, licence, leakage |
| arena | fair paired comparison |
| explain | root cause with evidence |
| audit | grader validity, reproducibility |
| verify | independent re-run |
| report | accessible reports |
| pluginwatch | static plugin review |

Full table with CLI support per skill: [Skills catalog](documents/evalsutra/06-skills-catalog.md).

<!-- generated:architecture -->
## Architecture

EvalSutra reads your suite and observations, grades each rule on your machine and writes reports to a local folder. What leaves the machine: nothing unless you opt in.

Diagrams, file locations and decision records: [ARCHITECTURE.md](ARCHITECTURE.md) and the [architecture page](https://shahvatsalofficial.github.io/evalsutra/architecture/).
<!-- /generated:architecture -->

## How this repo protects itself

Every pull request runs tests on Windows and Linux, CodeQL, secret scanning, dependency review, an OSV scan, actionlint, zizmor, a visual check, a coverage floor, and link and typo checks on the docs. Actions are pinned by commit. OpenSSF Scorecard runs weekly and uploads SARIF. Release files get an SBOM, checksums, a Sigstore signature and a provenance attestation. The map is [docs/ci.md](docs/ci.md).

## Repository map

- `packages/` — CLI, evaluator, reporters, self-audit
- `schemas/` — JSON Schema files for suite, observations, trace, report, capsule, policy
- `intel/`, `rules/`, `fixtures/` — signed intel bundle, secret/exposure rules, offline fixtures
- `suites/`, `examples/`, `policies/` — demo data
- `action.yml` — composite GitHub Action
- `skills/` and `.agents/skills/` — the same 18 skills; `.agents/skills` is canonical
- `.cursor/`, `.kiro/`, `.agent/`, `.claude-plugin/`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` — host discovery files that must stay at the root
- `documents/evalsutra/` — public docs and generated HTML
- `tests/`, `scripts/` — tests and release helpers
- `.github/` — workflows, issue forms, CODEOWNERS

Host files cannot move into one `agents/` folder: Cursor, Claude, Gemini, Codex, Kiro and Copilot look for those names at the repository root.

## Documentation

**Live site: https://shahvatsalofficial.github.io/evalsutra/** . Brand kit: https://shahvatsalofficial.github.io/evalsutra/brand/ . Source: [`documents/evalsutra/`](documents/evalsutra/) as Markdown with matching styled HTML in `html/`, deployed by GitHub Actions on every change.

| Audience | Read |
|---|---|
| Executives | [Executive summary](documents/evalsutra/01-executive-summary.md) |
| Product and QA | [Functional specification](documents/evalsutra/02-functional-specification.md), [User guide](documents/evalsutra/05-user-guide.md) |
| Engineers | [Architecture](documents/evalsutra/03-architecture.md), [Technical reference](documents/evalsutra/04-technical-reference.md) |
| Security and legal | [Security and legal](documents/evalsutra/07-security-and-legal.md) |
| Auditors | [Testing and evidence](documents/evalsutra/08-testing-and-evidence.md), [Audit and trust](documents/evalsutra/09-audit-and-trust.md) |
| Contributors | [Contributor handbook](documents/evalsutra/12-contributor-handbook.md), [CONTRIBUTING](CONTRIBUTING.md) |
| Everyone | [FAQ and glossary](documents/evalsutra/11-faq-and-glossary.md), [Roadmap and status](documents/evalsutra/13-roadmap-and-status.md), [Brand](documents/evalsutra/17-brand.md) |

## Status

**Implemented and tested (v0.9.1):** offline evaluator, 32 assertion types, statuses and gates, comparison, trace analysis, reports, repro capsule, installer, 18 skills, self-audit, JSON Schema files, signed intel bundle, `scan`/`deps`/`expose`, sandbox doctor, security pack, leak playbooks, opt-in command runner, importers, SARIF/OTLP exporters, reliability metrics, policy v2, GitHub Action, Ed25519 signatures, baselines, judge calibration, cost budgets, public API, read-only MCP server, review labels, scenario templates, documentation set.

**How this repo is kept safe:** `main` accepts pull requests only. Live required checks include CI gate, package smoke, workflow lint, secret scan, dependency review, CodeQL, visual contract, coverage floor, mutation score, and Alpine Node 22. This release also runs OSV scan and PR title lint; ruleset-as-code lists those as required and they are applied to live `main` after merge. Force push and deletion are blocked. Dependabot opens weekly grouped updates. Auto-merge is allowed only for safe Dependabot patch and minor updates after those checks pass. Set `AUTOMERGE_ENABLED=false` to stop auto-merge. Publish runs only after CI gate is green for that commit. If main turns red, one issue opens; a bot merge can get a revert pull request; a human commit is never reverted by script. `docs/maintaining.md` is the manual path. OSV-Scanner skips `fixtures/` because those lockfiles are planted test data.

**Not claimed:** Sigstore signing of evaluation reports (only release `SHA256SUMS` is signed that way, starting with 0.9.0), a single-file executable, a separate public demo repository with a blocked pull request, OpenSSF Gold.

**Unverified:** skill discovery inside live Cursor, Codex, Gemini CLI and Copilot; Linux and macOS results other than the public CI history.

## Security at a glance

Report a vulnerability privately with [this form](https://github.com/shahvatsalofficial/evalsutra/security/advisories/new): acknowledge in 3 days, fix plan in 14. The full list with proof links (SLSA level and what is missing, support policy, CVE path, Scorecard floor) is on [Security at a glance](documents/evalsutra/19-security-glance.md). The OpenSSF Best Practices [passing badge](https://www.bestpractices.dev/projects/18885) was earned on 2026-12-28 as project 18885. Gold is not claimed.

Check which workflow built a release:

```bash
gh release download v0.9.0 --repo shahvatsalofficial/evalsutra --pattern "*.tgz"
gh attestation verify evalsutra-0.9.0.tgz --repo shahvatsalofficial/evalsutra --format json --jq ".[].verificationResult.signature.certificate.buildSignerURI"
```

Real output, 2026-12-27:

```text
https://github.com/shahvatsalofficial/evalsutra/.github/workflows/publish.yml@refs/tags/v0.9.0
https://github.com/shahvatsalofficial/evalsutra/.github/workflows/release.yml@refs/tags/v0.9.0
```

## Security, privacy and legal

- Default path is offline: no telemetry, no accounts, no runtime dependencies, no install scripts. Check with `npx evalsutra offline-check`. `intel update --network` is opt-in. Secret scan never prints values.
- Threat model: [documents/evalsutra/16-threat-model.md](documents/evalsutra/16-threat-model.md). Security at a glance: [documents/evalsutra/19-security-glance.md](documents/evalsutra/19-security-glance.md).
- `run` writes reports atomically and refuses to overwrite unless `--force`.
- Fixtures and reports are treated as untrusted data; reports contain no script and escape all text.
- Licence: [Apache-2.0](LICENSE), [NOTICE](NOTICE), [third-party notices](THIRD_PARTY_NOTICES.md). Provided as is, without warranty.
- Not affiliated with Anthropic, OpenAI, Google, GitHub, Cursor or any tool named here. Names appear only to say which skill formats are supported.
- No regulatory compliance is claimed. Trademark clearance for the name has not been performed.
- Report vulnerabilities privately: see [SECURITY.md](SECURITY.md).

## Cite

See [CITATION.cff](CITATION.cff). Machine-readable summary for AI search tools: [llms.txt](llms.txt).

---

Created by Vatsal Shah · [GitHub](https://github.com/shahvatsalofficial/evalsutra) · [Docs](https://shahvatsalofficial.github.io/evalsutra/) · Apache-2.0
