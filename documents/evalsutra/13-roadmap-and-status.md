# Roadmap and status

Legend: **Done** = implemented and tested. **Planned** = not implemented. Nothing marked planned should be described to users as available.

## Status matrix (v0.10.0)

| Capability | Status |
|---|---|
| Offline replay evaluator, 32 assertion types | Done |
| Statuses, reason codes, evidence source rules | Done |
| Weighted score, coverage, Wilson interval, gate | Done |
| Compare with PASS / FAIL / INCONCLUSIVE and sign test | Done |
| Trace analysis | Done (heuristic) |
| Reports: JSON, Markdown, HTML, JUnit | Done |
| Repro capsule export and verify | Done (hash only, unsigned) |
| Skill installer with uninstall, dry-run, guards | Done |
| 18 skills | Done (instructions only) |
| Self-audit with MD and HTML report | Done |
| Documentation set with generated HTML and evidence | Done |
| Live agent runner | Done (opt-in `--consent`, temp folder) |
| Sandbox and consented command execution | Done |
| SARIF output | Done |
| JSON Schema files for suite, observation, report | Done |
| OpenTelemetry GenAI import and export | Done (offline fixtures) |
| Promptfoo, Inspect AI, Harbor, MCP Inspector adapters | Done (offline importers) |
| Calibrated LLM judge with human gold labels | Done (offline kappa; judge cannot pass alone) |
| `audit-plugin` static scanner | Done (`scan`) |
| Property-based and fuzz tests | Done (in-repo fuzz; no extra package) |
| Server API and accessible dashboard | Planned |
| Verified live skill discovery in each IDE | Planned |
| npm publication | Done (`evalsutra` on npm). Trusted publishing with provenance published `0.5.2`, `0.5.3`, `0.5.4`, `0.6.0`, `0.7.0`, `0.8.0`, `0.8.1`, `0.9.0`, `0.9.1`, and `0.10.0` |
| Signed releases, SBOM, Scorecard | SBOM, checksums, and GitHub artifact attestation on the GitHub Release; Scorecard runs; npm provenance is on the published tarball |

## Next milestones

1. **0.6**: shipped. Sandboxed local runner behind explicit consent, scan, intel, templates.
2. **0.7**: shipped. Offline proof, atomic writes, explain, FAQ source, Mix themes, threat model, brand page.
3. **0.8**: shipped. Playground subset, report charts, `doctor --upgrade` goldens, Drive brand files, architecture/compare/SEO checks. Live-host skill discovery and Sigstore stay unclaimed.
4. **0.8.1**: shipped. Drive brand kit 67 files, `/brand/` downloads, inline SVG logo, report mark. Live-host skill discovery and Sigstore stay unclaimed.
5. **0.9.0**: shipped. Offline kit, Sigstore-signed release `SHA256SUMS`, `verify-install` file manifest, security programme. Live-host skill discovery stays unclaimed. OpenSSF Gold is not claimed.
6. **0.9.1**: Best Practices project 18885 registered; first-party linter. Passing badge earned 2026-12-28. Live-host skill discovery stays unclaimed. OpenSSF Gold is not claimed.
7. **0.10.0**: shipped. Generated reference pages, benchmarks, safety net, launch kit, AI search files, SEO, architecture diagrams, sourced comparison, quality workflow pack, and the website data pack. Live-host skill discovery stays unclaimed. OpenSSF Gold is not claimed.
8. **1.0**: only when live-host compatibility is tested and the report schema is stable.

## Decisions deferred

Which single observability UI to support first (Opik or Phoenix; Phoenix licence differs). Whether to adopt Changesets or Release Please. DuckDB or SQLite storage (only if flat files stop being enough).

## How to propose a change

Open an issue with the problem, the evidence you can supply, and the test that would prove it works.
