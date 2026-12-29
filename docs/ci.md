# CI

Plain-language map of workflows. Required merge checks are listed in branch protection.

| Workflow | File | What it proves |
|---|---|---|
| Cross-platform CI | ci.yml | tests on Ubuntu and Windows, Node 22/24/26, then the CI gate |
| Quality | quality.yml | package smoke, coverage floor, mutation, no-egress, Alpine, actionlint, zizmor |
| Security | security.yml | gitleaks, dependency review (fail on high severity, licence allow-list), OSV-Scanner (skips `fixtures/`), harden-runner block mode |
| Dependabot automerge | dependabot-automerge.yml | safe Dependabot updates only |
| PR title | pr-title.yml | conventional title lint |
| Report-only | report-only.yml | live GitHub settings and Lighthouse phone scores; never fails a pull request |
| Diagrams | ci.yml | architecture rules and a mermaid-cli render of every diagram, feeding CI gate |
| CodeQL | codeql.yml | JavaScript and Actions analysis |
| Visual contract | visual.yml | 390 and 1440, light/dark/mix, axe, link check |
| Scorecard | scorecard.yml | weekly public score and SARIF upload |
| Pages | pages.yml | builds the documentation site and sends an IndexNow ping |
| Release | release.yml | tarball, SBOM, checksums, Sigstore signature and attestation |
| Publish | publish.yml | npm trusted publishing with provenance, after CI gate |
| Safety net | safety-net.yml | catch-up dispatch, one red-main issue and a post-publish install check |
| Refresh data | refresh-data.yml | weekly growth and Scorecard floor raise, monthly trends, visibility and comparison facts |
| Links and typos | ci.yml | offline internal links and known misspellings, feeding CI gate |

Every Ubuntu job that uses harden-runner runs in block mode. Only the hosts listed in that job's `allowed-endpoints` are reachable. When a job needs a new host, add it there. `scripts/check-workflows.mjs` fails when a documented external link or a comparison source is missing from its list. The Scorecard workflow cannot add other steps, and the mixed Windows and Linux matrix jobs and the Alpine container job do not use harden-runner.

The Scorecard floor in `.github/scorecard-floor.json` may stay or rise. CI rejects a change that lowers it.

Live Lighthouse runs only in the report-only workflow. The IndexNow ping after a Pages deploy is report only. Neither fails a pull request.
