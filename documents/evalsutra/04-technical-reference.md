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

## Commands

| Command | Purpose |
|---|---|
| `demo [--bad] [--out d]` | run the bundled demo suite on bundled synthetic data from any folder; `--bad` gives exit 2 |
| `doctor [--sandbox]` | environment facts as JSON; `liveAgentExecution` is `opt-in`; `--sandbox` prints a sandbox verdict |
| `init [--dir d] [--template name] [--security]` | write starter `suite.json` and `observations.json`; refuses to overwrite |
| `validate --suite s` | check a suite against runtime rules and `schemas/suite.schema.json`; exit 4 on errors |
| `validate --kind K --in path` | check observations, trace, report, capsule, or policy against the matching schema |
| `run --suite s --observations o --out d [--runner replay\|command] [--consent] [--dry-run] [--force]` | evaluate; write 4 report files atomically; refuses overwrite unless `--force`. Replay is the default. `command` needs `--consent` |
| `compare --baseline a.json --candidate b.json [--out f] [--report md\|html]` | paired comparison; lost evidence is FAIL; rechecks reportDigest |
| `report --in report.json --format md\|html\|junit` | re-render a report to stdout; rechecks reportDigest |
| `gate --report r.json [--policy p.json]` | apply a stricter policy; rechecks reportDigest |
| `verify-report --in report.json` | recompute digest and derived metrics; exit 4 on mismatch |
| `pass-at-k --n n --c c --k k` | unbiased pass@k |
| `trace analyze --input t.json [--forbid a,b] [--allow a,b]` | tool trace findings |
| `repro export --suite s --observations o --report r --out d` | build capsule |
| `repro verify dir [--expect-digest hex]` | check capsule hashes and extra files; integrity only, not authenticated |
| `audit [--out d]` | self-audit; writes `audit-report.json/.md/.html` |
| `install --ide x --project p [--skills a,b] [--dry-run]` | copy skills (x: claude, cursor, codex, gemini, copilot) |
| `uninstall --ide x --project p [--dry-run]` | remove unmodified EvalSutra files |
| `list-skills` | print the 18 skill names |
| `matrix` | host compatibility matrix: verified vs unknown |
| `intel status` / `intel update` | signed bundle status; `--network` is opt-in and writes only after the downloaded signature and checksum verify |
| `scan [path] [--history] [--baseline file] [--format json\|sarif\|text\|gitleaks\|trufflehog] [--fail-on severity]` | MCP, skill and secret review; never prints secret values |
| `deps [--dir d]` | offline lockfile and intel match |
| `expose --in file` | tech-stack exposure checks |
| `import <source> --in file [--out file]` | import a recorded trace as `imported_trace` |
| `export --in report.json --format sarif\|otlp\|summary\|comment\|prometheus` | export a report |
| `sign` / `verify` | Ed25519 sign and offline verify; not Sigstore |
| `map --standard ...` / `pack --report ...` | standards map and evidence pack; not a compliance claim |
| `leak plan <provider>` / `leak report` | private leak response; never posts |
| `case from-trace --trace file --id kebab-id` | propose a regression case; never overwrites |
| `baseline save\|list\|compare` | saved reports and drift |
| `judge` / `review` | calibration and human-label export; `model_judge` cannot prove a pass |
| `migrate --in file` | migrate a schemaVersion 1 document |
| `mcp` | read-only MCP stdio server |
| `docs` | print the offline FAQ from `docs/faq.json` |
| `explain --in report.json` | plain-language gate, reason, and next step |
| `support-bundle --in file --out dir` | redacted diagnostic bundle; never prints secret values |
| `verify-install [--dir path] [--manifest file]` | check every installed file against the manifest; exit 0 or 1; no network |
| `completion --shell bash\|powershell` | print a shell completion script |
| `offline-check` | fail if default packages import network or process APIs |

Every command accepts `--help`. An unknown `--runner` returns exit 1 with `not_supported`.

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
