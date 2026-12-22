# Feature status (v0.6.0)
Superseded in detail by documents/evalsutra/13-roadmap-and-status.md.

Verified locally on Windows 11, Node 24 (`npm test`: 164 tests, 2 skipped symlink tests that are POSIX-only). Linux/macOS results come only from real CI runs.

| Capability | Status | Evidence |
|---|---|---|
| Offline replay, schema checks | Implemented | tests, `npm run demo` |
| JSON Schema files for suite, observations, trace, report, capsule, policy | Implemented | `schemas/`, `tests/schema.test.mjs`, `evalsutra validate` |
| Assertions: 32 types including args, files, exit code, tokens, cost, path scope | Implemented | unit tests |
| Tool required/forbidden/order with prefix and case folding, max_steps, max_latency_ms | Implemented | unit tests |
| Statuses pass/fail/inconclusive/error/skipped/not_supported + reason codes | Implemented | unit tests |
| Evidence source types; model_judge/unverified_claim/unspecified can never prove a pass | Implemented | unit test |
| Gate NO_GO / REVIEW / GO_CANDIDATE, minPassRate, waivers, `gate --policy`, report digest recheck | Implemented | CLI tests |
| Wilson CI, exact sign test on paired comparison, pass@k CLI | Implemented | unit tests |
| Compare verdict PASS / FAIL / INCONCLUSIVE, lost evidence, confounders | Implemented | unit tests |
| Trace analysis (forbidden/unauthorized tool, loops, unsupported success claim, secrets) | Implemented (heuristic) | unit tests |
| Repro capsule export/verify (SHA-256, redacted, unsigned, extra-file detection) | Implemented | CLI test |
| Reports JSON, Markdown (escaped), HTML (escaped), JUnit with failure reasons | Implemented | tests |
| Installer for 18 skills: dry-run, no-clobber, uninstall with change detection, symlink guard | Implemented | CLI tests |
| 18 agent skills | Instructions only; host AI executes; CLI support listed per skill | SKILL.md |
| Coverage floor and mutation score | Implemented | `npm run check:coverage`, `npm run check:mutation` |
| Host skill discovery in live IDEs | Unverified | `evalsutra matrix` says unknown |
| Signed intel, scan, deps, expose, sandbox doctor, security pack, map/pack, leak playbooks | Implemented | Epic C tests |
| Opt-in command runner, importers, exporters, reliability, policy v2, Action, Ed25519 sign/verify, baselines, judge calibration, cost, API, MCP, review labels, templates | Implemented | Epic D tests |
| Live IDE skill discovery, Sigstore keyless, separate demo blocked-PR repository | Unverified or not shipped | matrix stays unknown; signatures are Ed25519 |
| Windows CI / macOS CI | Configured; see GitHub Actions for real results | |
| npm trusted publishing | Implemented. `publish.yml` published `evalsutra@0.5.2`, `0.5.3`, `0.5.4`, and `0.6.0` with provenance | GitHub Actions runs on those release tags |

`GO_CANDIDATE` is a recommendation on recorded evidence, not deployment approval. No target agent is run by EvalSutra.
