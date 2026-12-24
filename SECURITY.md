# Security policy

## Supported versions
Only the latest 0.x release receives fixes. Node 22 or newer is required; CI tests Node 22, 24 and 26.

## Deprecation notice
A command, flag, schema field or Node major is announced as deprecated in the CHANGELOG at least one minor release and 90 days before removal. A security fix may remove unsafe behaviour at once; the release notes say so.

## Reporting a vulnerability
Use GitHub **Private vulnerability reporting**: repository **Security** tab, **Report a vulnerability**, or open https://github.com/shahvatsalofficial/evalsutra/security/advisories/new directly. Do not open a public issue with exploit details. This is a single-maintainer project. Target: acknowledge in 3 days and publish a fix plan in 14 days when the maintainer is available.

## Verifying a release
From version 0.9.0, `release.yml` signs `SHA256SUMS` with Sigstore cosign (keyless). There is no long-lived public key. Check the certificate identity and issuer:

- Identity: `https://github.com/shahvatsalofficial/evalsutra/.github/workflows/release.yml@refs/tags/vX.Y.Z` (replace `X.Y.Z`)
- Issuer: `https://token.actions.githubusercontent.com`

```bash
cosign verify-blob SHA256SUMS --bundle SHA256SUMS.sigstore.json --trusted-root trusted_root.json --certificate-identity https://github.com/shahvatsalofficial/evalsutra/.github/workflows/release.yml@refs/tags/vX.Y.Z --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

Then check `SHA256SUMS`, install, and run `evalsutra verify-install --manifest evalsutra-X.Y.Z.manifest.sha256`. Get `cosign` and `trusted_root.json` from Sigstore, not from the release. Steps: [Offline install](documents/evalsutra/22-offline-install.md). Releases up to 0.8.1 have no Sigstore bundle.

## CVE path
1. The private report becomes a draft GitHub Security Advisory.
2. In the draft, the maintainer presses **Request CVE**. GitHub is a CVE Numbering Authority and assigns the number.
3. The fix is made in the advisory's private fork and released.
4. The advisory is published with the affected and fixed versions.

## Scope
EvalSutra processes local JSON by default. Replay makes no network calls. `intel update --network` and the opt-in command runner need explicit flags. Zero runtime dependencies. In scope: report HTML/XML injection, path traversal or symlink escape in `install`/`uninstall`, unsafe regex handling, secret leakage in reports or capsules, evaluator logic that turns missing evidence into a pass.

## Ground rules
- Never evaluate untrusted code outside an authorized sandbox.
- Treat imported outputs as untrusted data; never render them as raw HTML.
- Keep real secrets and private benchmarks out of issues and pull requests.
- If a scan finds a credential, do not paste the value, do not use the key, and do not post it publicly. Use `evalsutra leak plan <provider>` and revoke at the provider.

Public summary with proof links: [documents/evalsutra/19-security-glance.md](documents/evalsutra/19-security-glance.md). Full threat model and known limits: [documents/evalsutra/16-threat-model.md](documents/evalsutra/16-threat-model.md) and [documents/evalsutra/07-security-and-legal.md](documents/evalsutra/07-security-and-legal.md).
