# Architecture

## Purpose

EvalSutra grades recorded evidence of what an AI agent did. You write rules first. EvalSutra compares them with a saved run and returns NO_GO, REVIEW or GO_CANDIDATE. On the default path it does not run your agent and it does not call a model.

## Main parts

- `packages/cli/`: Reads your command and flags, then calls the right part.
- `packages/audit/`: Runs the built-in self-audit of this repository.
- `packages/mcp/`: Offers the same grading to AI editors over the Model Context Protocol.
- `packages/index.mjs`: Public entry point for programs that import EvalSutra.
- `packages/core/`: Checks inputs, grades each rule, computes the gate and writes files safely.
- `packages/reporters/`: Turns one result into HTML, JUnit and badge output.

All 38 modules are listed in [docs/architecture/parts.mmd](docs/architecture/parts.mmd).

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

### Context

You or your CI run the CLI on local files and get local reports.

```mermaid
flowchart TB
  user["You or your CI"]
  suite["Suite: your rules"]
  obs["Observations: the recorded run"]
  cli["EvalSutra CLI"]
  report["Reports and gate"]
  user --> suite
  user --> obs
  suite --> cli
  obs --> cli
  cli --> report
```

### Parts

Every module under packages/, grouped by folder. Arrows show which folder uses which, with indirect links left out. Not drawn: imports back into packages/cli/install.mjs.

```mermaid
flowchart TB
  subgraph part_cli["packages/cli"]
    cli_args["args.mjs"]
    cli_evalsutra["evalsutra.mjs"]
    cli_install["install.mjs"]
    cli_leftover["leftover.mjs"]
    cli_more["more.mjs"]
  end
  subgraph part_audit["packages/audit"]
    audit_audit["audit.mjs"]
  end
  subgraph part_mcp["packages/mcp"]
    mcp_server["server.mjs"]
  end
  subgraph part_root["packages/index.mjs"]
    index["index.mjs"]
  end
  subgraph part_core["packages/core"]
    core_assertions["assertions.mjs"]
    core_atomic["atomic.mjs"]
    core_capsule["capsule.mjs"]
    core_deps["deps.mjs"]
    core_evaluate["evaluate.mjs"]
    core_explain["explain.mjs"]
    core_exporters["exporters.mjs"]
    core_exposure["exposure.mjs"]
    core_features["features.mjs"]
    core_git_history["git-history.mjs"]
    core_importers["importers.mjs"]
    core_install_manifest["install-manifest.mjs"]
    core_intel_net["intel-net.mjs"]
    core_intel["intel.mjs"]
    core_offline["offline.mjs"]
    core_playground["playground.mjs"]
    core_policy["policy.mjs"]
    core_runner["runner.mjs"]
    core_sandbox["sandbox.mjs"]
    core_scan["scan.mjs"]
    core_schema["schema.mjs"]
    core_secretscan["secretscan.mjs"]
    core_security["security.mjs"]
    core_sign["sign.mjs"]
    core_stats["stats.mjs"]
    core_trace["trace.mjs"]
    core_upgrade["upgrade.mjs"]
  end
  subgraph part_reporters["packages/reporters"]
    reporters_checked_with["checked-with.mjs"]
    reporters_index["index.mjs"]
    reporters_theme["theme.mjs"]
  end
  part_audit --> part_core
  part_audit --> part_reporters
  part_cli --> part_audit
  part_cli --> part_mcp
  part_root --> part_core
  part_mcp --> part_core
```

### Data flow

One run from input files to reports.

```mermaid
flowchart TB
  args["Check flags"]
  scan["Scan inputs for secrets"]
  grade["Grade rules and compute gate"]
  render["Render report formats"]
  redact["Redact secrets"]
  write["Write files atomically"]
  args --> scan
  scan --> grade
  grade --> render
  render --> redact
  redact --> write
```

### Trust boundary

What leaves the machine: nothing unless the user opts in.

```mermaid
flowchart TB
  user["You run a command"]
  input["Default: read local JSON"]
  core["Replay on your machine"]
  disk["Local reports on disk"]
  intel_net["Opt-in: intel update --network"]
  intel_net_out["Downloads a signed intel bundle"]
  runner["Opt-in: run --runner command --consent"]
  runner_out["Starts a command you name"]
  git_history["Opt-in: scan --history"]
  git_history_out["Runs git log in your repository"]
  user --> input
  input --> core
  core --> disk
  user -.-> intel_net
  intel_net -.-> intel_net_out
  user -.-> runner
  runner -.-> runner_out
  user -.-> git_history
  git_history -.-> git_history_out
```

## Dependency rules

Rules live in `docs/architecture/.dependency-cruiser.json` and `data/architecture.json`. `node scripts/check-architecture.mjs` enforces them. ArchSutra can copy the folder rules with `npx archsutra-ai import-rules docs/architecture --dry-run`.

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

- [ADR 001: Offline by default](docs/adr/001-offline.md)
- [ADR 002: Node.js with zero runtime dependencies](docs/adr/002-language.md)
- [ADR 003: JSON, Markdown, HTML, and JUnit reports](docs/adr/003-outputs.md)
- [ADR 004: Apache-2.0](docs/adr/004-licence.md)
- [ADR 005: JSON suites and deterministic assertions](docs/adr/005-rule-format.md)

Template: [docs/adr/000-template.md](docs/adr/000-template.md). Full chapter: [documents/evalsutra/03-architecture.md](documents/evalsutra/03-architecture.md).
