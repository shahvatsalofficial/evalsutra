# Security at a glance

This page lists each public security item and where to check it. OpenSSF Gold is not claimed. A CII Best Practices badge is not claimed.

| Item | Status | Proof |
|---|---|---|
| Private vulnerability reporting | GitHub private reporting | [SECURITY.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/SECURITY.md) |
| Response target | Acknowledge in 3 days, fix plan in 14 days when the maintainer is available | [SECURITY.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/SECURITY.md) |
| Threat model | Written | [Threat model](16-threat-model.md) |
| Offline default | Static check plus `evalsutra offline-check` | `node scripts/check-offline.mjs` |
| Actions pinned by commit | Yes | [workflows](https://github.com/shahvatsalofficial/evalsutra/tree/main/.github/workflows) |
| CodeQL | On | [codeql.yml](https://github.com/shahvatsalofficial/evalsutra/blob/main/.github/workflows/codeql.yml) |
| Dependabot | Weekly, grouped | [dependabot.yml](https://github.com/shahvatsalofficial/evalsutra/blob/main/.github/dependabot.yml) |
| Secret scan | gitleaks | [security.yml](https://github.com/shahvatsalofficial/evalsutra/blob/main/.github/workflows/security.yml) |
| OSV | Scan of repository manifests | [security.yml](https://github.com/shahvatsalofficial/evalsutra/blob/main/.github/workflows/security.yml) |
| Scorecard | Runs; score is whatever the public Scorecard reports | [OpenSSF Scorecard](https://scorecard.dev/viewer/?uri=github.com/shahvatsalofficial/evalsutra) |
| SLSA | GitHub artifact attestation on the release tarball. Not a claimed SLSA level 3 | [release workflow](https://github.com/shahvatsalofficial/evalsutra/blob/main/.github/workflows/release.yml) |
| npm provenance | Trusted publishing on published 0.5.2, 0.5.3, 0.5.4, 0.6.0, and 0.7.0. 0.8.0 publishes only after this release tag | [npm](https://www.npmjs.com/package/evalsutra) |
| Support | Latest 0.x only. Node 22+ | [SECURITY.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/SECURITY.md) |
| CVE path | GitHub Security Advisory, then CVE if GitHub assigns one | [SECURITY.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/SECURITY.md) |

`/.well-known/security.txt` is published with the Pages site.
