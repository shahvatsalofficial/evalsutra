# Offline install

Copy five files to a machine with no network, check them, install, and verify. You need Node.js 22 or newer and npm on that machine. No registry is used.

<!--@diagram:offline-->

## 1. Get the files (connected machine)

From one GitHub Release (version 0.9.0 or newer; older releases have no signature bundle or file manifest):

| File | What it is |
|---|---|
| `evalsutra-X.Y.Z.tgz` | the package |
| `evalsutra-X.Y.Z.manifest.sha256` | SHA-256 of every file inside the package |
| `evalsutra-X.Y.Z.cdx.json` | CycloneDX SBOM |
| `SHA256SUMS` | SHA-256 of the three files above |
| `SHA256SUMS.sigstore.json` | Sigstore bundle: the signature over `SHA256SUMS` |

To check the signature offline, also carry the [cosign](https://github.com/sigstore/cosign/releases) binary and Sigstore's trusted root. Run `cosign initialize`, then copy `~/.sigstore/root/tuf-repo-cdn.sigstore.dev/targets/trusted_root.json`. Get both from Sigstore, not from the EvalSutra release.

## 2. Check the signature

Replace `X.Y.Z` with the release version.

```bash
cosign verify-blob SHA256SUMS --bundle SHA256SUMS.sigstore.json --trusted-root trusted_root.json --certificate-identity https://github.com/shahvatsalofficial/evalsutra/.github/workflows/release.yml@refs/tags/vX.Y.Z --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

It must print `Verified OK`. There is no long-lived public key to copy: the certificate identity (this repository's `release.yml` at that tag) and the issuer are what you check.

## 3. Check the sums

Linux:

```bash
sha256sum -c SHA256SUMS
```

Windows PowerShell:

```powershell
Get-Content SHA256SUMS | ForEach-Object { $h,$f = $_ -split '  '; if ((Get-FileHash $f).Hash -ne $h) { "BAD $f" } else { "ok  $f" } }
```

## 4. Install, verify, run the demo

```bash
npm install --offline --ignore-scripts ./evalsutra-X.Y.Z.tgz
npx --no-install evalsutra verify-install --manifest evalsutra-X.Y.Z.manifest.sha256
npx --no-install evalsutra demo
```

Real output of `verify-install`, from a kit built from this source on Windows (exit code 0):

```json
{
  "ok": true,
  "mode": "trusted-manifest",
  "files": 529,
  "problems": []
}
```

After one line was added to an installed file (exit code 1):

```json
{
  "ok": false,
  "mode": "trusted-manifest",
  "files": 529,
  "problems": [
    "changed: packages/core/sign.mjs"
  ]
}
```

The demo then prints `GO_CANDIDATE: recorded evidence met the suite thresholds`.

## What `verify-install` checks

- Every file in the installed package is hashed. It reports `changed:`, `missing:`, `extra:` and `symlink:` entries. Exit code 0 or 1. It makes no network call.
- With `--manifest`, the list comes from the release file you verified in steps 2 and 3. Use it.
- Without `--manifest`, it uses `install-manifest.sha256` inside the package. That finds accidents and partial edits. It does **not** find someone who rewrites both a file and that manifest.
- A source checkout has no manifest, so `verify-install` exits 1 there.
- It is run by the code it checks. If you suspect the installed CLI itself, reinstall from a tarball you verified.

## Build a kit yourself

```bash
node scripts/offline-kit.mjs
node scripts/offline-verify.mjs artifacts/offline-kit
```

A kit you build is not signed. Signing happens only in `release.yml`.

## Honest limits

- CI installs from a freshly built kit on Linux with networking disabled, and on Windows with the runner's network still on.
- The reproducible-build job packs two clean copies of the source on the same runner and compares the bytes. It does not claim Windows and Linux builds match each other.
- There is no single-file executable. Node.js is required.
- macOS is not checked.
- Report signatures from `evalsutra sign` stay Ed25519. Sigstore signs release `SHA256SUMS` only.
