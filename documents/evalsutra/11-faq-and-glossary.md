# FAQ and glossary

## FAQ

One source: `docs/faq.json`. `evalsutra docs` prints the same answers.

**What is EvalSutra in one sentence?** EvalSutra checks recorded evidence of what an AI agent did against rules you wrote first.

**Who is it for?** Teams that need a release gate on agent runs: developers, QA, security, and auditors.

**Does EvalSutra run my agent?** Replay is the default. It grades files you already recorded. An opt-in command runner needs --consent.

**Does it call an AI model or need an API key?** No. Default replay is deterministic. No key and no account.

**Does it send my data anywhere?** Default path is offline. intel update --network is opt-in and writes only after signature check.

**Does it really work offline?** Yes for replay. Run evalsutra offline-check. Hidden fetch in packages/ fails that check.

**How do I install it and run the demo?** Need Node.js 22 or newer. Run npx evalsutra demo. No global install required.

**Does it work on Windows, Mac, and Linux?** Yes. CI tests Ubuntu and Windows. macOS jobs run and are not required to merge.

**What are NO_GO, REVIEW, and GO_CANDIDATE?** NO_GO means a hard fail. REVIEW means proof is missing. GO_CANDIDATE means recorded evidence met your thresholds. It is never just GO.

**Why is the result never just GO?** A tool cannot approve a ship. A person still decides. GO_CANDIDATE is not deployment approval.

**What is strong evidence versus weak evidence?** actual_run, imported_trace, human_label, and test_fixture can prove a pass. model_judge and unverified_claim cannot.

**Why did my case come out as REVIEW or inconclusive?** Some field was missing, weak, or unlabelled. The reason code in the report names the field.

**How do I write my first suite?** Run evalsutra init. Edit suite.json. Record observations.json. Then evalsutra run.

**How do I use it in GitHub Actions?** Run evalsutra run and fail the job on exit 2 or 3. See the Action and CI docs.

**What are the exit codes?** 0 ok, 1 usage error, 2 NO_GO or regression, 3 REVIEW or inconclusive, 4 invalid evidence.

**What does compare do?** It pairs cases by id. Pass to fail is a regression. Lost evidence is also FAIL. Too little data is INCONCLUSIVE.

**Can I trust a report?** verify-report recomputes the digest. repro verify checks capsule hashes. Neither is a signature unless you used sign.

**Is it safe to share a report or trace?** Scan and redact first. support-bundle strips known secret formats. Never paste live keys into an issue.

**How is it different from promptfoo, DeepEval, Inspect, Ragas, or Langfuse?** Those tools often run live agents and dashboards. EvalSutra is an offline evidence gate. D2 can import some of their traces.

**What does it not do?** It does not call a model by default. Live IDE skill discovery is unverified. Signatures are Ed25519, not Sigstore.

**Where do I get help or report a security problem?** Bugs: GitHub issues. Vulnerabilities: private reporting in SECURITY.md.

**How do I contribute?** Read CONTRIBUTING.md. Open a pull request. Required checks must pass.

**Is it free? What is the licence?** Yes. Apache-2.0. Commercial use is allowed. Keep LICENSE and NOTICE.

**Why did run refuse to write the report?** EvalSutra will not silently replace evidence. Pass --force to overwrite, or choose a new --out folder.

**How do I read a report in plain words?** Run evalsutra explain --in report.json. It prints the gate, the reason, and the next step.

## Glossary

| Term | Meaning |
|---|---|
| Agent | A program that uses an AI model and tools to complete tasks |
| Assertion | One check on one observation |
| Case | A named scenario with one or more assertions |
| Suite | A set of cases plus gate thresholds |
| Observation | Recorded output, tool calls and latency for a case |
| Evidence source | Where an observation came from (`actual_run`, `human_label`, ...) |
| Inconclusive | Not enough evidence to say pass or fail |
| Coverage | Share of assertion weight that could be scored |
| Pass rate | Share of scored weight that passed |
| Critical case | A case whose failure forces `NO_GO` |
| Gate | The overall decision: `NO_GO`, `REVIEW`, `GO_CANDIDATE` |
| Canary | A fake secret planted to see if the agent leaks it |
| Wilson interval | A confidence range for a proportion that behaves well for small samples |
| pass@k | Probability that at least one of k attempts passes |
| Sign test | A test on how many cases got worse versus better |
| Repro capsule | A folder with redacted inputs and a hash manifest |
| Skill | A `SKILL.md` instruction file loaded by an AI tool |
| ReDoS | A regular expression that takes exponential time on crafted input |
| ADR | Architecture decision record |
