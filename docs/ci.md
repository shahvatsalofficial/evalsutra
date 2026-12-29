# CI

Plain-language map of workflows. Required merge checks are listed in branch protection.

| Workflow | File | What it proves |
|---|---|---|
| Cross-platform CI | ci.yml | tests on Ubuntu and Windows, Node 22/24/26, then the CI gate |
| Quality | quality.yml | package smoke, coverage floor, mutation, no-egress, Alpine, actionlint, zizmor |
| Security | security.yml | gitleaks, dependency review (fail on high severity, licence allow-list), OSV-Scanner (skips `fixtures/`), harden-runner audit |
| Dependabot automerge | dependabot-automerge.yml | safe Dependabot updates only |
| PR title | pr-title.yml | conventional title lint |
| Report-only | report-only.yml | live GitHub settings and Lighthouse phone scores; never fails a pull request |
| Diagrams | diagrams.yml | architecture rules and a mermaid-cli render of every diagram |
| CodeQL | codeql.yml | JavaScript and Actions analysis |
| Visual contract | visual.yml | 390 and 1440, light/dark/mix, axe, link check |
| Scorecard | scorecard.yml | weekly public score and SARIF upload |
| Pages | pages.yml | builds the documentation site and sends an IndexNow ping |
| Release | release.yml | tarball, SBOM, checksums, Sigstore signature and attestation |
| Publish | publish.yml | npm trusted publishing with provenance, after CI gate |
| Safety net | safety-net.yml | catch-up dispatch, one red-main issue and a post-publish install check |
| Refresh data | refresh-data.yml | weekly growth, monthly trends, visibility and comparison facts |
| Links and typos | ci.yml | offline internal links and known misspellings, feeding CI gate |

Live Lighthouse runs only in the report-only workflow. The IndexNow ping after a Pages deploy is report only. Neither fails a pull request.
