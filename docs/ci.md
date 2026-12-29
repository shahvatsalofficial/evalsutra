# CI

Plain-language map of workflows. Required merge checks are listed in branch protection.

| Workflow | What it proves |
|---|---|
| Cross-platform CI | tests on Ubuntu and Windows, Node 22/24/26 |
| Quality | package smoke, coverage floor, mutation, no-egress, Alpine, workflow lint, reproducible pack |
| Security | gitleaks, dependency review, OSV-Scanner (skips `fixtures/`), harden-runner audit |
| Dependabot automerge | safe Dependabot updates only |
| PR title | conventional title lint |
| Report-only | live GitHub settings and Lighthouse phone scores; never fails a pull request |
| Diagrams | architecture rules and a mermaid-cli render of every diagram |
| CodeQL | JavaScript and Actions analysis |
| Visual contract | 390 and 1440, light/dark/mix, axe, link check |
| Scorecard | weekly public score upload |
| Pages | builds the documentation site |
| Release | tarball, SBOM, checksums, attestation |
| Publish | npm trusted publishing |

Live Lighthouse runs only in the report-only workflow. The IndexNow ping after a Pages deploy is report only. Neither fails a pull request.
