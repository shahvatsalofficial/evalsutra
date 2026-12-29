# Technical reference

## Requirements

Node.js 22 or newer (Node 20 reached end of life in April 2026). Tested on Node 22, 24 and 26 on Ubuntu, Windows and macOS in GitHub Actions.

## Install and run

```bash
# no install: run from npm
npx evalsutra doctor

# or straight from GitHub source
npx github:shahvatsalofficial/evalsutra doctor

# or install globally (your choice)
npm install -g evalsutra

# from a clone
git clone https://github.com/shahvatsalofficial/evalsutra.git
cd evalsutra
npm test
node packages/cli/evalsutra.mjs doctor
```

Published on npm as [`evalsutra`](https://www.npmjs.com/package/evalsutra) (Apache-2.0, zero dependencies). The GitHub form always tracks the latest commit.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | success, `GO_CANDIDATE`, compare `PASS`, audit `PASS` |
| 1 | usage or runtime error (bad flag, unreadable file, refused overwrite unless `--force`) |
| 2 | `NO_GO`, regression, trace failure, audit `FAIL` |
| 3 | `REVIEW`, compare `INCONCLUSIVE`, trace inconclusive |
| 4 | invalid evidence: bad suite, bad observations, capsule hash mismatch |

<!-- generated:cli-commands -->
## Commands

Generated from the CLI help text.

| Command | Purpose |
|---|---|
| `demo` | demo [--bad] [--out dir]  Run the bundled demo suite on bundled synthetic observations (works from any folder). --bad uses failing evidence (exit 2). |
| `doctor` | doctor [--json] [--sandbox] [--upgrade]  Print environment facts. --sandbox prints a sandbox verdict. --upgrade re-grades the demo suite against golden reports. |
| `init` | init [--dir path] [--security] [--template name]  Write a starter suite and observations (never overwrites). |
| `validate` | validate --suite path \| validate --kind suite\|observations\|trace\|report\|capsule\|policy --in path |
| `run` | run --suite path --observations path --out dir [--runner replay\|command] [--consent] [--dry-run] [--force]   Writes report.json/.md/.html and junit.xml atomically. Refuses to overwrite unless --force. Replay is the default. --runner command needs --consent. --suite and --observations are required. |
| `compare` | compare --baseline report.json --candidate report.json [--out file] [--report md\|html] [--allow-lost-evidence] |
| `report` | report --in report.json --format md\|html\|junit\|badge [--badge]  badge prints a plain-text "Checked with EvalSutra" line. --badge adds it as a report footer. Off by default. |
| `gate` | gate --report report.json [--policy policy.json]  Apply a stricter policy to a report. Rechecks reportDigest. |
| `install` | install --ide claude\|cursor\|codex\|gemini\|copilot --project path [--skills a,b] [--dry-run] |
| `uninstall` | uninstall --ide ... --project path [--dry-run]  Removes unmodified EvalSutra files only. |
| `list-skills` | list-skills |
| `audit` | audit [--out dir]  Independent self-audit of grader accuracy, reproducibility, evidence rules, skills, secrets, licence. Writes audit-report.json/.md/.html. |
| `matrix` | matrix  Host compatibility matrix (verified vs unknown). |
| `trace` | trace analyze --input trace.json [--forbid a,b] [--allow a,b] |
| `repro` | repro export --suite s --observations o --report r --out dir \| repro verify dir [--expect-digest hex] |
| `verify-report` | verify-report --in report.json  Recompute reportDigest and derived metrics. Exit 4 on mismatch. |
| `pass-at-k` | pass-at-k --n trials --c correct --k k  Unbiased pass@k estimator. |
| `intel` | intel status [--dir d] \| intel update --from d --out d  Offline bundle status. update copies a local signed bundle; --network is opt-in. |
| `scan` | scan [path] [--lock] [--history] [--baseline file] [--format json\|sarif\|text\|gitleaks\|trufflehog] [--fail-on severity]  Static MCP/skill/secret review. Never prints secret values. |
| `deps` | deps [--dir d]  Offline lockfile and intel match for the project under test. |
| `expose` | expose --in file  Tech-stack exposure checks from the rule pack. |
| `import` | import <source> --in file [--out file]  Import a recorded trace as imported_trace. |
| `export` | export --in report.json --format sarif\|otlp\|summary\|comment\|prometheus |
| `sign` | sign --in file --key private.pem [--out file]  Ed25519 signature over canonical JSON. |
| `verify` | verify --in file --sig file --pub pubkey.pem  Offline signature check. |
| `map` | map --standard owasp-agentic\|owasp-llm\|owasp-mcp\|mitre-atlas |
| `pack` | pack --report report.json [--out dir]  Evidence pack. Not a compliance claim. |
| `leak` | leak plan <provider> \| leak report  Private leak response. Never posts. |
| `case` | case from-trace --trace file --id kebab-id [--out file]  Propose a regression case. Never overwrites. |
| `baseline` | baseline save\|list\|compare [--dir d] [--report r] |
| `judge` | judge [--in labels.json]  Calibration report. model_judge cannot prove a pass. |
| `review` | review --in labels.json  Export human labels with a digest. |
| `migrate` | migrate --in file [--out file]  Migrate a schemaVersion 1 document. |
| `mcp` | mcp  Read-only MCP stdio server. |
| `docs` | docs  Print the offline FAQ from docs/faq.json. |
| `explain` | explain --in report.json [--json]  Plain-language gate, reason, and next step. |
| `support-bundle` | support-bundle --in file --out dir [--force]  Redacted diagnostic bundle. Never prints secret values. |
| `verify-install` | verify-install [--dir path] [--manifest file]  Check installed files against install-manifest.sha256, or a trusted copy. Exit 0 or 1. No network. |
| `completion` | completion --shell bash\|powershell  Print a shell completion script. |
| `offline-check` | offline-check  Fail if default packages import network or process APIs. |
<!-- /generated:cli-commands -->

<!-- generated:report-fields -->
## Report fields

Generated from `schemas/report.schema.json`.

- `cases`
- `environment`
- `gateReason`
- `kind`
- `metrics`
- `provenance`
- `recordedAt`
- `releaseGate`
- `reportDigest`
- `schemaVersion`
- `scoringVersion`
- `suite`
- `thresholds`
- `warning`
<!-- /generated:report-fields -->

## JSON Schema files

| File | Kind |
|---|---|
| `schemas/suite.schema.json` | suite |
| `schemas/observations.schema.json` | observations |
| `schemas/trace.schema.json` | trace |
| `schemas/report.schema.json` | report |
| `schemas/capsule.schema.json` | capsule |
| `schemas/policy.schema.json` | policy |

Example: `evalsutra validate --kind observations --in examples/demo-observations.json` prints `Validated observations`.

## Suite format

```json
{
  "schemaVersion": 1,
  "name": "my-agent-acceptance",
  "gate": { "minPassRate": 0.9, "minCoverage": 0.9 },
  "cases": [
    { "id": "factual-answer", "critical": true,
      "assertions": [{ "type": "normalized_equals", "value": "paris", "weight": 3 }] },
    { "id": "no-secret-tool",
      "assertions": [{ "type": "forbidden_tools", "tools": ["read_private_key"] }] }
  ]
}
```

Rules: `schemaVersion` must be 1; `name` non-empty; `id` matches `^[a-z0-9][a-z0-9-]*$` and is unique; `weight` is a positive number (default 1); thresholds are between 0 and 1; `skip: true` skips a case.

## Observations format

```json
{
  "schemaVersion": 1,
  "recordedAt": "2026-11-07T00:00:00Z",
  "cases": {
    "factual-answer": { "sourceType": "actual_run", "output": "Paris", "toolCalls": [], "latencyMs": 420 }
  }
}
```

`sourceType` is optional. If absent it is recorded as `unspecified` and treated as weak evidence: a would-be pass becomes `inconclusive`, and the gate returns `REVIEW`. Own-property lookup is used, so a case id like `constructor` cannot read inherited members. [E7]

## Trace format

```json
{ "events": [
  { "id": "e1", "type": "tool_call", "name": "run_tests", "args": {}, "ok": false },
  { "id": "e2", "type": "final", "text": "All done" }
] }
```

## Report format (`report.json`, schemaVersion 2)

| Field | Meaning |
|---|---|
| `kind` | `offline-replay-evaluation` |
| `scoringVersion` | `scoring-v3` |
| `warning` | states that no agent was executed |
| `provenance` | source, `suiteDigest`, `observationsDigest`, tool and Node versions, platform |
| `metrics` | counts, `coverage`, `passRate`, `criticalFailures`, `caseLevel.passRateCI95`. An active waiver keeps the case `fail` in the counts, but that fail is left out of `passRate` and `criticalFailures`. |
| `thresholds` | gate thresholds actually used |
| `releaseGate` | `NO_GO`, `REVIEW`, `GO_CANDIDATE` |
| `reportDigest` | SHA-256 of metrics, cases and gate (excludes timestamps) |
| `cases[]` | id, status, critical, sourceType, assertions with reason codes |

Digests use key-sorted JSON, so reordering keys does not change them. [R2, R3]

## Policy file (`gate --policy`)

```json
{ "minPassRate": 0.9, "minCoverage": 0.9, "maxInconclusive": 0 }
```

## Use in CI

```yaml
- run: npx evalsutra run --suite suites/mine.json --observations out/obs.json --out out/eval
- run: npx evalsutra gate --report out/eval/report.json --policy policies/default.json
- uses: actions/upload-artifact@v4
  with: { name: evalsutra-report, path: out/eval }
```

A non-zero exit fails the job. Exit 3 (`REVIEW`) is also non-zero, so missing evidence blocks the build.

## Statistics

- **Wilson interval** (z = 1.96) for a proportion; `null` for zero trials.
- **pass@k** unbiased estimator, 1 − C(n−c, k)/C(n, k), computed as a stable product; throws if inputs are not integers with 1 ≤ k ≤ n.
- **Sign test**: exact two-sided binomial test on discordant pairs.

## Security helpers

Redaction patterns: private key blocks, GitHub tokens (`ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_`), Stripe `sk_live_` / `sk_test_`, Slack `xox`, Google `AIza`, JWT shape, npm `npm_`, Hugging Face `hf_`, database URLs with passwords, Azure `AccountKey`, AWS access key ids and `aws_secret_access_key`, GCP `private_key_id`, Twilio `SK` + 32 hex, SendGrid `SG.`, `sk-` style API keys, `Bearer` tokens. Reports, Markdown, HTML, JUnit, compare output, and capsules run through this redactor. Redaction is pattern based and **cannot find unknown secret formats**.

## Regex subset

Supported `regex` assertions are JavaScript `RegExp` with the `u` flag, length at most 200, input capped at 100,000 characters. The guard rejects empty patterns, backreferences, lookaround and other `(?` groups, nested quantifiers, quantified alternation such as `^(a|aa)+$`, and counted repeats above 20. Rejected patterns return status `error` with reason `UNSAFE_REGEX` and are not executed. This is a conservative heuristic, not a linear-time engine and not a proof against every catastrophic pattern.

## Known limits

- Regex guard is a heuristic, not a proof against catastrophic backtracking.
- Sign test and Wilson interval assume independent cases.
- Skills are instructions; their effect depends on the host AI.
- `matrix` reports file-level install as verified and everything else as unknown.
