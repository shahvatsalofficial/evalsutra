# Feature status (v0.10.0)
Superseded in detail by documents/evalsutra/13-roadmap-and-status.md.

Verified locally on Windows 11, Node 24 (`npm test`: 266 tests, 2 skipped symlink tests that are POSIX-only). Linux/macOS results come only from real CI runs.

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
| Coverage floor and mutation score | Implemented | local coverage 98.13% lines, 83.31% branches, 97.30% functions; floors 90/80/80. Mutation score was not re-run in this change |
| Host skill discovery in live IDEs | Unverified | `evalsutra matrix` says unknown |
| Signed intel, scan, deps, expose, sandbox doctor, security pack, map/pack, leak playbooks | Implemented | Epic C tests |
| Opt-in command runner, importers, exporters, reliability, policy v2, Action, Ed25519 sign/verify, baselines, judge calibration, cost, API, MCP, review labels, templates | Implemented | Epic D tests |
| Offline proof, atomic writes, explain, support-bundle, verify-install, FAQ source, Mix themes, threat model | Implemented | leftovers-07 tests, `offline-check`, `docs/faq.json` |
| Playground subset, report charts, doctor --upgrade goldens, Drive manifest icons, architecture/compare/SEO checks | Implemented | leftovers-08 tests, `check-seo`, `check-aeo`, `fixtures/reports` |
| Pages inventory: `pages.json`, generated CLI/report reference, skills catalog, changelog page | Implemented | `tests/pages-inventory.test.mjs`, `scripts/check-pages.mjs` |
| Benchmarks page generated only from `benchmarks/results.json` | Implemented | `tests/benchmarks.test.mjs`, `scripts/check-benchmarks.mjs` |
| Hands-off safety net: publish gate, catch-up, red main, post-publish check, manual path | Implemented | `tests/safety-net.test.mjs`, `scripts/check-safety-net.mjs` |
| Launch kit, share cards, demo GIF, growth page, opt-in badge | Implemented | `tests/launch.test.mjs`, `scripts/check-launch.mjs` |
| Generated llms files, Markdown mirrors, facts block, AI crawler rules, visibility score | Implemented. MCP Registry entry is prepared and not yet published | `tests/aieo.test.mjs`, `scripts/check-aieo.mjs` |
| SEO share cards and sitemap, generated architecture diagrams, sourced comparison, quality workflow pack | Implemented | `tests/seo.test.mjs`, `tests/architecture.test.mjs`, `tests/compare.test.mjs`, `tests/workflows.test.mjs` |
| Website data pack: gaps, five flows, scenarios, site index | Implemented | `tests/flows.test.mjs`, `scripts/check-flows.mjs` |
| Drive brand kit 67 files, `/brand/` downloads, inline SVG logo, report mark | Implemented | `check-brand`, brand-081 tests |
| Offline kit, per-file manifest, `verify-install` exit 0/1 | Implemented | `tests/offline-release.test.mjs`, `scripts/offline-verify.mjs` |
| Byte-identical tarball from two clean copies | Implemented (same OS and Node; cross-OS not claimed) | `scripts/reproducible-pack.mjs` |
| Sigstore keyless signature of release `SHA256SUMS` | Ran at tag `v0.9.0`. Release assets include `SHA256SUMS.sigstore.json` | https://github.com/shahvatsalofficial/evalsutra/releases/tag/v0.9.0 |
| Single-file executable | Not shipped | |
| Live IDE skill discovery, separate demo blocked-PR repository | Unverified or not shipped | matrix stays unknown; report signatures are Ed25519 |
| Security programme: glance page, security.txt, pinned-action, Scorecard-floor and promise checks, property-based tests, job-level workflow permissions | Implemented. Live Pages `security.txt` returned 200 on 2026-12-27. Best Practices passing badge earned 2026-12-28 as project 18885 | `tests/security-programme.test.mjs`, `fuzz/`, `scripts/visual-browser.mjs` |
| OpenSSF Best Practices badge | Passing (100 percent on 2026-12-28). Gold not claimed | `.github/bestpractices-status.json`, https://www.bestpractices.dev/projects/18885 |
| First-party JavaScript lint | Implemented | `scripts/check-lint.mjs`, `tests/lint.test.mjs` |
| Windows CI / macOS CI | Configured; see GitHub Actions for real results | |
| Scorecard floor that only rises, harden-runner block mode, required diagram render | Implemented | `tests/workflows.test.mjs`, `tests/scorecard-ratchet.test.mjs` |
| npm trusted publishing | Implemented. `publish.yml` published `evalsutra@0.5.2`, `0.5.3`, `0.5.4`, `0.6.0`, `0.7.0`, `0.8.0`, `0.8.1`, `0.9.0`, `0.9.1`, and `0.10.0` with provenance | GitHub Actions runs on those release tags |

`GO_CANDIDATE` is a recommendation on recorded evidence, not deployment approval. No target agent is run by EvalSutra.

## Limits

- Skill discovery inside a live IDE has not been verified.
- EvalSutra ships no single-file executable and needs Node.js.
- There is no separate public demo repository that shows a blocked pull request.
- Trace analysis uses fixed heuristics and can miss or over-report problems.
