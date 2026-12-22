# Offline install

Air-gapped machines can install from a USB copy of a GitHub Release. No registry is required after the files are copied.

## Steps

1. Copy `evalsutra-X.Y.Z.tgz` and `SHA256SUMS` from the GitHub Release.
2. Check the hash: compare `SHA256SUMS` with the tarball.
3. Optional online check: `gh attestation verify evalsutra-X.Y.Z.tgz --repo shahvatsalofficial/evalsutra`.
4. If `SHA256SUMS.sig` and `release.pub` are present, `evalsutra verify-install` checks the Ed25519 signature. Report signatures stay Ed25519. This project does not claim Sigstore keyless signing of reports.
5. Install the tarball with `npm install --offline ./evalsutra-X.Y.Z.tgz` or unpack it.
6. Run `npx evalsutra verify-install` and `npx evalsutra demo`.

## Honest limits

- GitHub artifact attestation is the release signature path. A detached Ed25519 file is used only when those files are present.
- Hash check still works with no network.
- macOS install is not a required CI check.
