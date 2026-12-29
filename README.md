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
| Version | 0.10.0 |
| Offline | Yes on the default path; network use is opt-in |
| Last release | 2026-12-29 |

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

Every pull request runs tests on Windows and Linux, CodeQL, secret scanning, dependency review, an OSV scan, actionlint, zizmor, a visual check, a coverage floor, link and typo checks on the docs, and a render of every diagram. Actions are pinned by commit. Ubuntu-only jobs reach only the network hosts on their allow-list. OpenSSF Scorecard runs weekly and uploads SARIF. Its recorded floor only rises. Release files get an SBOM, checksums, a Sigstore signature and a provenance attestation. The map is [docs/ci.md](docs/ci.md).

<!-- generated:flows-and-gaps -->
## Flows and known gaps

The same flows and gaps are on the [flows and gaps page](https://shahvatsalofficial.github.io/evalsutra/html/27-flows-and-gaps.html). Other sites can read them from [data/site/index.json](data/site/index.json).

<details><summary>How it works</summary>

EvalSutra checks your flags, scans the inputs for secrets, grades each rule, computes the gate and writes redacted reports.

```mermaid
flowchart TB
  args["Check flags"]
  scan["Scan inputs for secrets"]
  grade["Grade rules and compute gate"]
  render["Render report formats"]
  redact["Redact secrets"]
  write["Write files atomically"]
  args --> scan
  scan --> grade
  grade --> render
  render --> redact
  redact --> write
```

1. Check flags leads to Scan inputs for secrets
2. Scan inputs for secrets leads to Grade rules and compute gate
3. Grade rules and compute gate leads to Render report formats
4. Render report formats leads to Redact secrets
5. Redact secrets leads to Write files atomically

[SVG](flows/how-it-works.svg) · [Text](flows/how-it-works.txt)

</details>

<details><summary>What runs offline and what leaves the machine</summary>

Default replay runs on your machine. Only the opt-in commands use the network or start a process.

```mermaid
flowchart TB
  user["You run a command"]
  input["Default: read local JSON"]
  core["Replay on your machine"]
  disk["Local reports on disk"]
  intel_net["Opt-in: intel update --network"]
  intel_net_out["Downloads a signed intel bundle"]
  runner["Opt-in: run --runner command --consent"]
  runner_out["Starts a command you name"]
  git_history["Opt-in: scan --history"]
  git_history_out["Runs git log in your repository"]
  user --> input
  input --> core
  core --> disk
  user -.-> intel_net
  intel_net -.-> intel_net_out
  user -.-> runner
  runner -.-> runner_out
  user -.-> git_history
  git_history -.-> git_history_out
```

1. You run a command leads to Default: read local JSON
2. Default: read local JSON leads to Replay on your machine
3. Replay on your machine leads to Local reports on disk
4. You run a command optionally leads to Opt-in: intel update --network
5. Opt-in: intel update --network optionally leads to Downloads a signed intel bundle
6. You run a command optionally leads to Opt-in: run --runner command --consent
7. Opt-in: run --runner command --consent optionally leads to Starts a command you name
8. You run a command optionally leads to Opt-in: scan --history
9. Opt-in: scan --history optionally leads to Runs git log in your repository

[SVG](flows/architecture.svg) · [Text](flows/architecture.txt)

</details>

<details><summary>Setup and what to do when a step fails</summary>

Install Node.js, check the environment, try the demo, create a starter suite, validate it and run it.

```mermaid
flowchart TB
  node["Install Node.js 22 or newer"]
  nodefail["If it fails: upgrade Node.js"]
  doctor["Run evalsutra doctor"]
  doctorfail["If it fails: run evalsutra verify-install"]
  demo["Run evalsutra demo"]
  demofail["If it fails: read the error and run evalsutra audit"]
  init["Run evalsutra init --dir evals"]
  initfail["If it fails: pick an empty folder"]
  validate["Run evalsutra validate --suite evals/suite.json"]
  validatefail["If it fails: fix the listed schema errors"]
  run["Run evalsutra run --suite evals/suite.json --observations evals/observations.json"]
  node --> doctor
  node -.-> nodefail
  doctor --> demo
  doctor -.-> doctorfail
  demo --> init
  demo -.-> demofail
  init --> validate
  init -.-> initfail
  validate --> run
  validate -.-> validatefail
```

1. Install Node.js 22 or newer leads to Run evalsutra doctor
2. Install Node.js 22 or newer optionally leads to If it fails: upgrade Node.js
3. Run evalsutra doctor leads to Run evalsutra demo
4. Run evalsutra doctor optionally leads to If it fails: run evalsutra verify-install
5. Run evalsutra demo leads to Run evalsutra init --dir evals
6. Run evalsutra demo optionally leads to If it fails: read the error and run evalsutra audit
7. Run evalsutra init --dir evals leads to Run evalsutra validate --suite evals/suite.json
8. Run evalsutra init --dir evals optionally leads to If it fails: pick an empty folder
9. Run evalsutra validate --suite evals/suite.json leads to Run evalsutra run --suite evals/suite.json --observations evals/observations.json
10. Run evalsutra validate --suite evals/suite.json optionally leads to If it fails: fix the listed schema errors

[SVG](flows/setup.svg) · [Text](flows/setup.txt)

</details>

<details><summary>Use in CI and what blocks a merge</summary>

Your pipeline records observations, EvalSutra grades them, and any exit code other than 0 fails the job.

```mermaid
flowchart TB
  pr["A pull request changes the agent"]
  record["Your pipeline runs the agent and records observations"]
  validate["evalsutra validate --suite evals/suite.json"]
  run["evalsutra run --suite evals/suite.json --observations out/observations.json --out out/eval"]
  gate["evalsutra gate --report out/eval/report.json --policy evals/policy.json"]
  ok["Exit code 0: the job passes"]
  block["Exit code 2, 3 or 4: the job fails and blocks the merge"]
  upload["Upload out/eval so reviewers see the failing case"]
  pr --> record
  record --> validate
  validate --> run
  run --> gate
  gate --> ok
  gate --> block
  block --> upload
```

1. A pull request changes the agent leads to Your pipeline runs the agent and records observations
2. Your pipeline runs the agent and records observations leads to evalsutra validate --suite evals/suite.json
3. evalsutra validate --suite evals/suite.json leads to evalsutra run --suite evals/suite.json --observations out/observations.json --out out/eval
4. evalsutra run --suite evals/suite.json --observations out/observations.json --out out/eval leads to evalsutra gate --report out/eval/report.json --policy evals/policy.json
5. evalsutra gate --report out/eval/report.json --policy evals/policy.json leads to Exit code 0: the job passes
6. evalsutra gate --report out/eval/report.json --policy evals/policy.json leads to Exit code 2, 3 or 4: the job fails and blocks the merge
7. Exit code 2, 3 or 4: the job fails and blocks the merge leads to Upload out/eval so reviewers see the failing case

[SVG](flows/ci-use.svg) · [Text](flows/ci-use.txt)

</details>

<details><summary>Results, exit codes and next steps</summary>

Each exit code has one meaning and one next step.

```mermaid
flowchart TB
  result["Read the result of evalsutra run"]
  c0["Exit code 0: GO_CANDIDATE"]
  n0["Next: review it as a recommendation, not deployment approval"]
  c1["Exit code 1: usage or runtime error"]
  n1["Next: check the flags with --help or run evalsutra doctor"]
  c2["Exit code 2: NO_GO or FAIL"]
  n2["Next: fix the failing case and run again"]
  c3["Exit code 3: REVIEW or INCONCLUSIVE"]
  n3["Next: run evalsutra explain and record the missing evidence"]
  c4["Exit code 4: invalid evidence"]
  n4["Next: run evalsutra validate or evalsutra verify-report"]
  result --> c0
  c0 --> n0
  result --> c1
  c1 --> n1
  result --> c2
  c2 --> n2
  result --> c3
  c3 --> n3
  result --> c4
  c4 --> n4
```

1. Read the result of evalsutra run leads to Exit code 0: GO_CANDIDATE
2. Exit code 0: GO_CANDIDATE leads to Next: review it as a recommendation, not deployment approval
3. Read the result of evalsutra run leads to Exit code 1: usage or runtime error
4. Exit code 1: usage or runtime error leads to Next: check the flags with --help or run evalsutra doctor
5. Read the result of evalsutra run leads to Exit code 2: NO_GO or FAIL
6. Exit code 2: NO_GO or FAIL leads to Next: fix the failing case and run again
7. Read the result of evalsutra run leads to Exit code 3: REVIEW or INCONCLUSIVE
8. Exit code 3: REVIEW or INCONCLUSIVE leads to Next: run evalsutra explain and record the missing evidence
9. Read the result of evalsutra run leads to Exit code 4: invalid evidence
10. Exit code 4: invalid evidence leads to Next: run evalsutra validate or evalsutra verify-report

[SVG](flows/results.svg) · [Text](flows/results.txt)

</details>

### Known gaps

| What is missing | Why | Workaround | Planned | Source | Issue |
|---|---|---|---|---|---|
| Proof that each AI editor discovers the installed skills. | Only the file copy is tested in CI. Live editors are not part of the test runs. | Run evalsutra install with --dry-run, then check in your editor that the skill appears. | yes | [docs/STATUS.md](docs/STATUS.md) | [#43](https://github.com/shahvatsalofficial/evalsutra/issues/43) |
| A standalone executable that runs without Node.js. | EvalSutra ships as a plain Node.js package with zero runtime dependencies. | Install Node.js 22 or newer, or use the offline kit described in the offline install page. | no | [docs/STATUS.md](docs/STATUS.md) | [#44](https://github.com/shahvatsalofficial/evalsutra/issues/44) |
| A public demo repository with a pull request blocked by the gate. | The bundled demo runs locally and has no hosted pipeline of its own. | Run evalsutra demo --bad to see a NO_GO result and exit code 2. | no | [docs/STATUS.md](docs/STATUS.md) | [#45](https://github.com/shahvatsalofficial/evalsutra/issues/45) |
| Complete detection of every problem in a trace. | Trace findings come from fixed rules over the recorded events. | Treat findings as leads, check the named event ids, and add suite rules for anything critical. | no | [docs/STATUS.md](docs/STATUS.md) | [#50](https://github.com/shahvatsalofficial/evalsutra/issues/50) |
| Sigstore signing for evaluation reports. | Sigstore would add a dependency and a network step to an offline tool. | Use evalsutra sign and evalsutra verify with your own Ed25519 key. | yes | [ROADMAP.md](ROADMAP.md) | [#46](https://github.com/shahvatsalofficial/evalsutra/issues/46) |
| A dashboard or hosted server. | EvalSutra keeps evidence on your machine and writes local files. | Open report.html, or export results with evalsutra export to the tool you already use. | yes | [ROADMAP.md](ROADMAP.md) | [#47](https://github.com/shahvatsalofficial/evalsutra/issues/47) |
| A signature on repro capsules. | Capsules only record SHA-256 hashes of their files. | Store the manifest digest somewhere you trust and pass it with --expect-digest, or sign the report. | no | [documents/evalsutra/16-threat-model.md](documents/evalsutra/16-threat-model.md) | [#48](https://github.com/shahvatsalofficial/evalsutra/issues/48) |
| Full isolation for the opt-in command runner. | The runner uses a temporary folder and a reduced environment, which is not a hardened sandbox. | Keep the default replay mode, or run the command inside your own container or virtual machine. | no | [documents/evalsutra/16-threat-model.md](documents/evalsutra/16-threat-model.md) | [#49](https://github.com/shahvatsalofficial/evalsutra/issues/49) |
<!-- /generated:flows-and-gaps -->

## Repository map

- `packages/` — CLI, evaluator, reporters, self-audit
- `data/`, `flows/` — site data, known gaps and flow diagrams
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

**Implemented and tested (v0.10.0):** offline evaluator, 32 assertion types, statuses and gates, comparison, trace analysis, reports, repro capsule, installer, 18 skills, self-audit, JSON Schema files, signed intel bundle, `scan`/`deps`/`expose`, sandbox doctor, security pack, leak playbooks, opt-in command runner, importers, SARIF/OTLP exporters, reliability metrics, policy v2, GitHub Action, Ed25519 signatures, baselines, judge calibration, cost budgets, public API, read-only MCP server, review labels, scenario templates, documentation set.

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
