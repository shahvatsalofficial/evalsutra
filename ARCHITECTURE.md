# Architecture

EvalSutra grades recorded evidence. It does not run your agent on the default path.

## Purpose

Read a suite and observations, apply deterministic assertions, write a report, and return a gate: `NO_GO`, `REVIEW`, or `GO_CANDIDATE`.

## Main parts

- `packages/cli/evalsutra.mjs` — command line
- `packages/core/evaluate.mjs` — grader and gate
- `packages/reporters/` — Markdown, HTML, JUnit
- `packages/core/offline.mjs` — default path must not import network APIs
- `intel/` — signed offline bundle

## One request

1. CLI reads `--suite` and `--observations`.
2. `evaluateSuite` scores each case.
3. Gate uses pass rate, coverage, and critical failures.
4. Reports write atomically. Overwrite needs `--force`.

## Trust boundary

Default replay reads local JSON and writes local reports. `intel update --network` and `run --runner command --consent` are opt-in. Live IDE skill discovery is unverified. Report signatures are Ed25519; `release.yml` signs release `SHA256SUMS` with Sigstore. OpenSSF Gold is not claimed.

Diagrams: [docs/architecture/](docs/architecture/). Decision records: [docs/adr/](docs/adr/). Full chapter: [documents/evalsutra/03-architecture.md](documents/evalsutra/03-architecture.md).
