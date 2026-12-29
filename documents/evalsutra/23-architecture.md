# Architecture overview

EvalSutra grades recorded evidence of what an AI agent did. You write rules first. EvalSutra compares them with a saved run and returns NO_GO, REVIEW or GO_CANDIDATE. On the default path it does not run your agent and it does not call a model.

## Main parts

- `packages/cli/`: Reads your command and flags, then calls the right part.
- `packages/audit/`: Runs the built-in self-audit of this repository.
- `packages/mcp/`: Offers the same grading to AI editors over the Model Context Protocol.
- `packages/index.mjs`: Public entry point for programs that import EvalSutra.
- `packages/core/`: Checks inputs, grades each rule, computes the gate and writes files safely.
- `packages/reporters/`: Turns one result into HTML, JUnit and badge output.

## One request from input to report

1. The CLI checks the command and its flags. (`packages/cli/args.mjs`)
2. Inputs are scanned for secret fingerprints. A hit is reported without its value. (`packages/core/secretscan.mjs`)
3. The suite and observations are read and validated. Each rule is graded as pass, fail or inconclusive. (`packages/core/evaluate.mjs`)
4. The gate is computed from critical failures, coverage and pass rate. The report gets a digest. (`packages/core/evaluate.mjs`)
5. The same report is rendered as JSON, Markdown, HTML and JUnit. (`packages/reporters/index.mjs`)
6. Known secret patterns are redacted from every output. (`packages/core/security.mjs`)
7. Files are written atomically. An existing report is kept unless you pass --force. (`packages/core/atomic.mjs`)

## Where files are read and written

| Action | Where | Why |
|---|---|---|
| Reads | `--suite and --observations` | Your rules and the recorded run. |
| Reads | `intel/ inside the package` | The bundled, signed intelligence data. |
| Writes | `--out, default artifacts/latest` | report.json, report.md, report.html and junit.xml. |
| Writes | `artifacts/demo` | Output of evalsutra demo. |
| Writes | `--out, default artifacts/compare.json` | Output of evalsutra compare. |
| Writes | `Your project's editor skill folder` | Only when you run evalsutra install. |
| Writes | `--out, default intel-cache` | Only when you run evalsutra intel update. |

## Trust boundary

What leaves the machine: nothing unless the user opts in. Default replay reads local JSON and writes local reports. These commands are the only opt-in exceptions:

- `intel update --network`: Downloads a signed intel bundle (`packages/core/intel-net.mjs`).
- `run --runner command --consent`: Starts a command you name (`packages/core/runner.mjs`).
- `scan --history`: Runs git log in your repository (`packages/core/git-history.mjs`).

Report signatures are Ed25519. `release.yml` signs release `SHA256SUMS` with Sigstore. Live IDE skill discovery is unverified. OpenSSF Gold is not claimed.

## Diagrams

Use the zoom buttons to look closer. Each diagram has a text version.

### Context

<!--@arch:context-->

### Parts

<!--@arch:parts-->

### Data flow

<!--@arch:data-flow-->

### Trust boundary

<!--@arch:trust-->

## Dependency rules

CI enforces these rules from `docs/architecture/.dependency-cruiser.json`.

- `no-cycles`: Modules must not import each other in a loop.
- `core-not-to-cli-entry`: Core code must not import the command line entry.
- `core-not-to-cli-commands`: Core code must not import CLI command handlers.
- `core-not-to-reporters`: Core code must not depend on report formats.
- `core-not-to-mcp`: Core code must not depend on the MCP server.
- `core-not-to-audit`: Core code must not depend on the self-audit.
- `reporters-not-to-cli`: Reporters only format results.
- `reporters-not-to-core`: Reporters receive a finished result and do not grade.
- `mcp-not-to-cli-entry`: The MCP server uses core directly.
- `offline-core`: only the opt-in modules may use network or process APIs.
- `opt-in-callers`: only `packages/cli/more.mjs` may import an opt-in module.
- `offline-roots`: the grader, the public entry point, the MCP server and the reporters cannot reach an opt-in module.

## Decision records

- [ADR 001: Offline by default](https://github.com/shahvatsalofficial/evalsutra/blob/main/docs/adr/001-offline.md): Replay reads local JSON. Network stays opt-in.
- [ADR 002: Node.js with zero runtime dependencies](https://github.com/shahvatsalofficial/evalsutra/blob/main/docs/adr/002-language.md): Ship ESM JavaScript and no runtime packages.
- [ADR 003: JSON, Markdown, HTML, and JUnit reports](https://github.com/shahvatsalofficial/evalsutra/blob/main/docs/adr/003-outputs.md): Write four report formats from one evaluation object.
- [ADR 004: Apache-2.0](https://github.com/shahvatsalofficial/evalsutra/blob/main/docs/adr/004-licence.md): License under Apache-2.0 with NOTICE.
- [ADR 005: JSON suites and deterministic assertions](https://github.com/shahvatsalofficial/evalsutra/blob/main/docs/adr/005-rule-format.md): Suites are JSON with typed assertions. Missing evidence is inconclusive.

Source: [ARCHITECTURE.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/ARCHITECTURE.md). Full chapter: [Architecture](03-architecture.md).
