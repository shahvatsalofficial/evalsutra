# Security at a glance

This page lists each public security item and where to check it. OpenSSF Gold is not claimed. The OpenSSF Best Practices passing badge is earned.

<!--@diagram:disclosure-->

## The list

| Item | Status | Proof |
|---|---|---|
| Private vulnerability reporting | On, checked with the GitHub API on 2026-12-24 | [Report form](https://github.com/shahvatsalofficial/evalsutra/security/advisories/new) |
| security.txt | Served at `/evalsutra/.well-known/security.txt` on the Pages site | [security.txt](https://shahvatsalofficial.github.io/evalsutra/.well-known/security.txt) |
| Response times | Acknowledge in 3 days, fix plan in 14 days (a target of one maintainer, not a guarantee) | [SECURITY.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/SECURITY.md) |
| OpenSSF Scorecard | Public Scorecard 7.5, read 2026-12-29; CI holds it as the floor | [Live score](https://scorecard.dev/viewer/?uri=github.com/shahvatsalofficial/evalsutra), [floor file](https://github.com/shahvatsalofficial/evalsutra/blob/main/.github/scorecard-floor.json) |
| OpenSSF Best Practices badge | Passing badge earned on 2026-12-28 as project 18885. Passing criteria 100 percent. Gold is not claimed | [Project 18885](https://www.bestpractices.dev/projects/18885), [badge](https://www.bestpractices.dev/projects/18885/badge), [registry query](https://www.bestpractices.dev/projects.json?url=https://github.com/shahvatsalofficial/evalsutra) |
| Pinned actions | Every action is pinned by commit SHA and CI fails otherwise | [check](https://github.com/shahvatsalofficial/evalsutra/blob/main/scripts/check-pinned-actions.mjs), [workflows](https://github.com/shahvatsalofficial/evalsutra/tree/main/.github/workflows) |
| CodeQL | On for JavaScript and workflows, every pull request and weekly | [codeql.yml](https://github.com/shahvatsalofficial/evalsutra/blob/main/.github/workflows/codeql.yml), [runs](https://github.com/shahvatsalofficial/evalsutra/actions/workflows/codeql.yml) |
| Dependabot | Weekly, for actions and the locked build and test tools | [dependabot.yml](https://github.com/shahvatsalofficial/evalsutra/blob/main/.github/dependabot.yml) |
| SLSA level | Build Level 2 with GitHub artifact attestations. Level 3 is not claimed | [attestations](https://github.com/shahvatsalofficial/evalsutra/attestations), [GitHub definition](https://docs.github.com/en/actions/concepts/security/artifact-attestations) |
| Supported Node versions | Node 22 or newer; CI tests Node 22, 24 and 26 | [ci.yml](https://github.com/shahvatsalofficial/evalsutra/blob/main/.github/workflows/ci.yml) |
| Releases that get security fixes | Only the latest 0.x release | [SECURITY.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/SECURITY.md) |
| Deprecation notice | At least one minor release and 90 days before removal | [SECURITY.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/SECURITY.md), [stability contract](20-stability.md) |
| CVE path | GitHub Security Advisory, then Request CVE (GitHub assigns the number) | [SECURITY.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/SECURITY.md), [GitHub docs](https://docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/publishing-a-repository-security-advisory) |
| Fuzzing | Property-based tests with a fixed seed on every pull request | [properties](https://github.com/shahvatsalofficial/evalsutra/blob/main/fuzz/properties.js) |
| npm provenance | Trusted publishing on 0.5.2 through 0.10.0 | [npm](https://www.npmjs.com/package/evalsutra) |
| Threat model | Written | [Threat model](16-threat-model.md) |
| Offline default | Static check plus `evalsutra offline-check` | [check-offline](https://github.com/shahvatsalofficial/evalsutra/blob/main/scripts/check-offline.mjs) |
| Secret and dependency scans | gitleaks, OSV-Scanner, dependency review | [security.yml](https://github.com/shahvatsalofficial/evalsutra/blob/main/.github/workflows/security.yml) |

## Check a release yourself

Download the release package and ask GitHub which workflow built it:

```bash
gh release download v0.10.0 --repo shahvatsalofficial/evalsutra --pattern "*.tgz"
gh attestation verify evalsutra-0.10.0.tgz --repo shahvatsalofficial/evalsutra --format json --jq ".[].verificationResult.signature.certificate.buildSignerURI"
```

Real output, 2026-12-29:

```text
https://github.com/shahvatsalofficial/evalsutra/.github/workflows/publish.yml@refs/tags/v0.10.0
https://github.com/shahvatsalofficial/evalsutra/.github/workflows/release.yml@refs/tags/v0.10.0
```

## SLSA: what is missing for Level 3

- The build, the tests and the signing run in the same workflow job. Level 3 needs the build in an isolated reusable workflow that repository code in the caller cannot change.
- No published verification policy tells users which builder identity to require.
- Releases up to 0.8.1 carry no provenance file among the release assets. The release workflow attaches `evalsutra-<version>.intoto.jsonl` from 0.9.0.

This level is our own reading of GitHub's definition. Nobody outside the project has assessed it.

## Support policy

- Security fixes go into the next release of the latest 0.x line. Older releases get none: upgrade.
- Node 22 or newer. CI tests Node 22, 24 and 26. Dropping a Node major counts as a deprecation.
- A command, flag, schema field or Node major is announced as deprecated in the CHANGELOG at least one minor release and 90 days before removal. A security fix may remove unsafe behaviour at once; the release notes say so.

## CVE path

1. The reporter sends a private report with the form above.
2. The maintainer acknowledges it and opens a draft GitHub Security Advisory.
3. In the draft, press **Request CVE**. GitHub is a CVE Numbering Authority and assigns the number.
4. Fix in the advisory's private fork, release, and publish to npm.
5. Publish the advisory with the affected and fixed versions.

## Known limits

- The security.txt standard expects the file at the domain root. A project Pages site can only serve it under `/evalsutra/`.
- Scorecard items that code cannot fix: Code-Review (one maintainer), Maintained (repository younger than 90 days), and part of Branch-Protection (no required second approver). The Best Practices passing badge was earned on 2026-12-28 and now counts in the Scorecard. The recorded floor only rises: CI rejects a lower floor, and a weekly job raises it after a better public score.
