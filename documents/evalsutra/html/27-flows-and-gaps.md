# Flows and known gaps

Five flows show how EvalSutra works, how to set it up, how to use it in CI and what each result means. The known gaps list what is still missing.

## Flows

Use the zoom buttons to look closer. Each flow has a numbered text version.

### How it works

EvalSutra checks your flags, scans the inputs for secrets, grades each rule, computes the gate and writes redacted reports.

1. Check flags leads to Scan inputs for secrets
2. Scan inputs for secrets leads to Grade rules and compute gate
3. Grade rules and compute gate leads to Render report formats
4. Render report formats leads to Redact secrets
5. Redact secrets leads to Write files atomically

### What runs offline and what leaves the machine

Default replay runs on your machine. Only the opt-in commands use the network or start a process.

1. You run a command leads to Default: read local JSON
2. Default: read local JSON leads to Replay on your machine
3. Replay on your machine leads to Local reports on disk
4. You run a command optionally leads to Opt-in: intel update --network
5. Opt-in: intel update --network optionally leads to Downloads a signed intel bundle
6. You run a command optionally leads to Opt-in: run --runner command --consent
7. Opt-in: run --runner command --consent optionally leads to Starts a command you name
8. You run a command optionally leads to Opt-in: scan --history
9. Opt-in: scan --history optionally leads to Runs git log in your repository

### Setup and what to do when a step fails

Install Node.js, check the environment, try the demo, create a starter suite, validate it and run it.

1. Install Node.js 22 or newer leads to Run evalsutra doctor
2. Install Node.js 22 or newer optionally leads to If it fails: upgrade Node.js
3. Run evalsutra doctor leads to Run evalsutra demo
4. Run evalsutra doctor optionally leads to If it fails: run evalsutra verify-install
5. Run evalsutra demo leads to Run evalsutra init --dir evals
6. Run evalsutra demo optionally leads to If it fails: read the error and run evalsutra audit
7. Run evalsutra init --dir evals leads to Run evalsutra validate --suite evals/suite.json
8. Run evalsutra init --dir evals optionally leads to If it fails: pick an empty folder
9. Run evalsutra validate --suite evals/suite.json leads to Run evalsutra run --suite evals/suite.json --observations evals/observations.json
10. Run evalsutra validate --suite evals/suite.json optionally leads to If it fails: fix the listed schema errors

### Use in CI and what blocks a merge

Your pipeline records observations, EvalSutra grades them, and any exit code other than 0 fails the job.

1. A pull request changes the agent leads to Your pipeline runs the agent and records observations
2. Your pipeline runs the agent and records observations leads to evalsutra validate --suite evals/suite.json
3. evalsutra validate --suite evals/suite.json leads to evalsutra run --suite evals/suite.json --observations out/observations.json --out out/eval
4. evalsutra run --suite evals/suite.json --observations out/observations.json --out out/eval leads to evalsutra gate --report out/eval/report.json --policy evals/policy.json
5. evalsutra gate --report out/eval/report.json --policy evals/policy.json leads to Exit code 0: the job passes
6. evalsutra gate --report out/eval/report.json --policy evals/policy.json leads to Exit code 2, 3 or 4: the job fails and blocks the merge
7. Exit code 2, 3 or 4: the job fails and blocks the merge leads to Upload out/eval so reviewers see the failing case

### Results, exit codes and next steps

Each exit code has one meaning and one next step.

1. Read the result of evalsutra run leads to Exit code 0: GO_CANDIDATE
2. Exit code 0: GO_CANDIDATE leads to Next: review it as a recommendation, not deployment approval
3. Read the result of evalsutra run leads to Exit code 1: usage or runtime error
4. Exit code 1: usage or runtime error leads to Next: check the flags with --help or run evalsutra doctor
5. Read the result of evalsutra run leads to Exit code 2: NO_GO or FAIL
6. Exit code 2: NO_GO or FAIL leads to Next: fix the failing case and run again
7. Read the result of evalsutra run leads to Exit code 3: REVIEW or INCONCLUSIVE
8. Exit code 3: REVIEW or INCONCLUSIVE leads to Next: run evalsutra explain and record the missing evidence
9. Read the result of evalsutra run leads to Exit code 4: invalid evidence
10. Exit code 4: invalid evidence leads to Next: run evalsutra validate or evalsutra verify-report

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
