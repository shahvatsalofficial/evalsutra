# Architecture overview

EvalSutra grades recorded evidence. Default replay reads local JSON and writes local reports. Nothing leaves the machine unless you opt in.

## Parts

- CLI: `packages/cli/evalsutra.mjs`
- Grader: `packages/core/evaluate.mjs`
- Reporters: `packages/reporters/`
- Offline allow-list: `packages/core/offline.mjs`

## Trust boundary

`intel update --network` and `run --runner command --consent` are opt-in. Report signatures are Ed25519; `release.yml` signs release `SHA256SUMS` with Sigstore. OpenSSF Gold is not claimed.

Diagrams live in `docs/architecture/`. Decision records live in `docs/adr/`. Root overview: `ARCHITECTURE.md`.
