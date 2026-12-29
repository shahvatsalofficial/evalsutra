# Flows and known gaps

Five flows show how EvalSutra works, how to set it up, how to use it in CI and what each result means. The known gaps list what is still missing.

## Flows

Use the zoom buttons to look closer. Each flow has a numbered text version.

### How it works

<!--@flow:how-it-works-->

### What runs offline and what leaves the machine

<!--@flow:architecture-->

### Setup and what to do when a step fails

<!--@flow:setup-->

### Use in CI and what blocks a merge

<!--@flow:ci-use-->

### Results, exit codes and next steps

<!--@flow:results-->

## Use cases

Each command below runs on a recorded fixture in the repository.

### Release engineer

A change to the agent should not ship if a critical rule fails.

```text
evalsutra run --suite suites/demo.json --observations examples/demo-observations-bad.json --dry-run
```

Expected: NO_GO with exit code 2, so the pipeline stops.

### Agent developer

You want proof that the recorded run met every rule you wrote.

```text
evalsutra run --suite suites/demo.json --observations examples/demo-observations.json --dry-run
```

Expected: GO_CANDIDATE with exit code 0. This is a recommendation, not deployment approval.

### Code reviewer

The agent says all tests pass, but you do not trust the claim.

```text
evalsutra trace analyze --input examples/traces/bad-trace.json
```

Expected: The unsupported success claim is reported with its event id and exit code 2.

### Security reviewer

A new MCP server or skill needs a static review before the team installs it.

```text
evalsutra scan fixtures/scan/poisoned-mcp.json
```

Expected: Critical findings are listed without secret values and the command exits 2.

### Auditor

You received a report and need to know it was not edited.

```text
evalsutra verify-report --in fixtures/reports/0.9.1-demo.json
```

Expected: The digest and metrics match and the command exits 0. An edited report exits 4.

### Evaluation lead

You use a model as a judge and want to know how often it agrees with people.

```text
evalsutra judge --in fixtures/judge/labels.json
```

Expected: A kappa agreement score is printed. A model judge still cannot prove a pass alone.

## Known gaps

Every gap quotes the document that states it and links to a GitHub issue.

### Proof that each AI editor discovers the installed skills

- **Why:** Only the file copy is tested in CI. Live editors are not part of the test runs.
- **Workaround:** Run evalsutra install with --dry-run, then check in your editor that the skill appears.
- **Planned:** yes
- **Source:** [docs/STATUS.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/docs/STATUS.md): "Skill discovery inside a live IDE has not been verified."
- **Issue:** [#43](https://github.com/shahvatsalofficial/evalsutra/issues/43)

### A standalone executable that runs without Node.js

- **Why:** EvalSutra ships as a plain Node.js package with zero runtime dependencies.
- **Workaround:** Install Node.js 22 or newer, or use the offline kit described in the offline install page.
- **Planned:** no
- **Source:** [docs/STATUS.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/docs/STATUS.md): "EvalSutra ships no single-file executable and needs Node.js."
- **Issue:** [#44](https://github.com/shahvatsalofficial/evalsutra/issues/44)

### A public demo repository with a pull request blocked by the gate

- **Why:** The bundled demo runs locally and has no hosted pipeline of its own.
- **Workaround:** Run evalsutra demo --bad to see a NO_GO result and exit code 2.
- **Planned:** no
- **Source:** [docs/STATUS.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/docs/STATUS.md): "There is no separate public demo repository that shows a blocked pull request."
- **Issue:** [#45](https://github.com/shahvatsalofficial/evalsutra/issues/45)

### Complete detection of every problem in a trace

- **Why:** Trace findings come from fixed rules over the recorded events.
- **Workaround:** Treat findings as leads, check the named event ids, and add suite rules for anything critical.
- **Planned:** no
- **Source:** [docs/STATUS.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/docs/STATUS.md): "Trace analysis uses fixed heuristics and can miss or over-report problems."
- **Issue:** [#50](https://github.com/shahvatsalofficial/evalsutra/issues/50)

### Sigstore signing for evaluation reports

- **Why:** Sigstore would add a dependency and a network step to an offline tool.
- **Workaround:** Use evalsutra sign and evalsutra verify with your own Ed25519 key.
- **Planned:** yes
- **Source:** [ROADMAP.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/ROADMAP.md): "Evaluation reports cannot be signed with Sigstore."
- **Issue:** [#46](https://github.com/shahvatsalofficial/evalsutra/issues/46)

### A dashboard or hosted server

- **Why:** EvalSutra keeps evidence on your machine and writes local files.
- **Workaround:** Open report.html, or export results with evalsutra export to the tool you already use.
- **Planned:** yes
- **Source:** [ROADMAP.md](https://github.com/shahvatsalofficial/evalsutra/blob/main/ROADMAP.md): "EvalSutra has no dashboard or hosted server."
- **Issue:** [#47](https://github.com/shahvatsalofficial/evalsutra/issues/47)

### A signature on repro capsules

- **Why:** Capsules only record SHA-256 hashes of their files.
- **Workaround:** Store the manifest digest somewhere you trust and pass it with --expect-digest, or sign the report.
- **Planned:** no
- **Source:** [documents/evalsutra/16-threat-model.md](16-threat-model.md): "Repro capsules are hashed but not signed."
- **Issue:** [#48](https://github.com/shahvatsalofficial/evalsutra/issues/48)

### Full isolation for the opt-in command runner

- **Why:** The runner uses a temporary folder and a reduced environment, which is not a hardened sandbox.
- **Workaround:** Keep the default replay mode, or run the command inside your own container or virtual machine.
- **Planned:** no
- **Source:** [documents/evalsutra/16-threat-model.md](16-threat-model.md): "The opt-in command runner starts the command you name with your own user rights."
- **Issue:** [#49](https://github.com/shahvatsalofficial/evalsutra/issues/49)

Data: [data/site/index.json](https://github.com/shahvatsalofficial/evalsutra/blob/main/data/site/index.json).
