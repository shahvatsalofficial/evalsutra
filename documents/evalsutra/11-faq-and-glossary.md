# FAQ and glossary

## FAQ

One source: docs/faq.json. evalsutra docs prints the same answers.

**What is EvalSutra in one sentence?** EvalSutra checks recorded evidence of what an AI agent did against rules you wrote first. It grades local JSON files, treats missing proof as inconclusive, and returns NO_GO, REVIEW, or GO_CANDIDATE. It does not call a model on the default path and it does not approve a ship.

**Who is it for?** EvalSutra is for developers, QA leads, security reviewers, product owners, and auditors who need a release gate on agent runs. It is useful when you already have traces or observations and want a deterministic check. It is not a hosted dashboard and it is not a live model harness.

**Does EvalSutra run my agent?** Replay is the default. EvalSutra grades files you already recorded and does not execute the target agent. An opt-in command runner exists behind --consent and a sandbox check. Live editor skill discovery is unverified. GO_CANDIDATE is not deployment approval for any team.

**Does it call an AI model or need an API key?** No. Default replay is deterministic and needs no key and no account. The CLI reads local suite and observation files and writes local reports. A model judge opinion cannot prove a pass. Network use is limited to documented opt-in commands, not the core grader.

**Does it send my data anywhere?** The default path is offline. Suites, observations, traces, and reports stay on the machine that runs the CLI. intel update --network is opt-in and writes files only after the signature and checksum verify. There is no telemetry in the product.

**Does it really work offline?** Yes for replay. Run evalsutra offline-check to confirm the default path. A hidden fetch in packages/ fails that check. CI also runs a no-egress demo. Optional network commands are named in doctor and stay off unless you pass the matching flag.

**How do I install it and run the demo?** You need Node.js 22 or newer. Run npx evalsutra demo. No global install is required. For an air-gapped machine, copy the release offline kit, check the signature and hashes, install the tarball with npm --offline, then run verify-install and demo. See the offline install page.

**Does it work on Windows, Mac, and Linux?** Yes. The CLI is Node.js and CI tests Ubuntu and Windows on Node 22, 24, and 26. macOS jobs run and are not required to merge. Scripts use Node and path.join so they work in PowerShell and cmd. macOS is not claimed as a required check.

**What are NO_GO, REVIEW, and GO_CANDIDATE?** NO_GO means a hard fail, such as a critical case or a missed pass-rate threshold. REVIEW means proof is missing or too weak. GO_CANDIDATE means recorded evidence met your thresholds. The result is never just GO, because a tool cannot approve a ship.

**Why is the result never just GO?** A tool cannot approve a ship. GO_CANDIDATE means the recorded evidence met the suite thresholds you wrote. A person still decides whether to deploy. Missing evidence stays inconclusive. Weak sources such as model_judge cannot prove a pass on their own.

**What is strong evidence versus weak evidence?** actual_run, imported_trace, human_label, and test_fixture can prove a pass when the assertion matches. model_judge, unverified_claim, and an unlabelled source cannot prove a pass. Missing fields stay inconclusive. The report names the reason code for each assertion result in the case.

**Why did my case come out as REVIEW or inconclusive?** Some field was missing, weak, or unlabelled, so the grader refused to guess. The reason code in the report names the field, such as NO_LATENCY or WEAK_SOURCE. Collect the missing evidence and run again. REVIEW is not a pass and is not a fail.

**How do I write my first suite?** Run evalsutra init to copy a starter suite and observations file. Edit suite.json with the checks that must pass. Record observations.json from a real run. Then run evalsutra run with --suite, --observations, and --out. Read the gate and the reason.

**How do I use it in GitHub Actions?** Run evalsutra run in the job and fail on exit 2 or 3. Keep report.json as an artifact. The composite Action runs the checked-out CLI. Replay stays offline. Do not treat GO_CANDIDATE as permission to merge or deploy the change.

**What are the exit codes?** Exit 0 means the command succeeded. Exit 1 is a usage error. Exit 2 is NO_GO or a regression. Exit 3 is REVIEW or inconclusive. Exit 4 is invalid evidence. Scripts and CI should treat any non-zero code as a failed gate unless you document otherwise.

**What does compare do?** compare pairs cases by id between a baseline report and a candidate report. Pass to fail is a regression and FAIL. Lost evidence is also FAIL. Too little paired data is INCONCLUSIVE, not a guess. Use it before you switch a model or a prompt.

**Can I trust a report?** verify-report recomputes the digest from metrics, cases, and the gate. repro verify checks capsule hashes. Neither check is a signature unless you used evalsutra sign. An edited report fails verify-report. Share reports only after you scan and redact any secrets.

**Is it safe to share a report or trace?** Scan and redact first. support-bundle strips known secret formats and refuses leftover secret patterns. Never paste live keys into an issue. Reports escape HTML. Capsules hash files. A shared report can still contain task text, so review it before you publish.

**How is it different from promptfoo, DeepEval, Inspect, Ragas, or Langfuse?** Those tools often run live agents, call models, or host dashboards. EvalSutra is an offline evidence gate on recorded files. Use a live harness when you need to run the model. Use EvalSutra when missing proof must not become a pass. Import can read some of their traces.

**What does it not do?** It does not call a model by default. Live IDE skill discovery is unverified. Report signatures are Ed25519; Sigstore signs only the release SHA256SUMS, from 0.9.0. OpenSSF Gold is not claimed. A CII badge is not claimed. GO_CANDIDATE is not deployment approval. The playground grades a documented assertion subset.

**Where do I get help or report a security problem?** Open a GitHub issue for bugs and docs gaps. Report vulnerabilities through private reporting in SECURITY.md. Do not paste exploit details or live secrets into a public issue. The maintainer target is acknowledge in 3 days and a fix plan in 14 days when available.

**How is the project itself secured?** The Security at a glance page lists each item with proof: private vulnerability reporting, security.txt, 3 and 14 day response targets, Scorecard, pinned actions, CodeQL, Dependabot, SLSA Build Level 2, support policy and CVE path. Best Practices passing badge earned as project 18885. Gold is not claimed.

**How do I contribute?** Read CONTRIBUTING.md, run npm test, and open a pull request. Required checks must pass on Windows and Linux. Do not add a runtime dependency. Do not claim more than the tests prove. Keep replay offline by default. One pull request should stay focused.

**Is it free? What is the licence?** Yes. EvalSutra is free to use, including commercial use, under Apache-2.0. Keep LICENSE and NOTICE when you redistribute. The package has zero runtime dependencies. There is no paid tier and no account. See CITATION.cff if you cite the tool in a paper.

**Why did run refuse to write the report?** EvalSutra will not silently replace evidence. If the output folder already holds a report, run exits and asks for --force or a new --out folder. Writes are atomic, so a crash should not leave a half report as the finished file.

**How do I read a report in plain words?** Run evalsutra explain --in report.json. It prints the gate, the reason, what was not proven, and the next step. The HTML report starts with the same summary, then charts, filters, and case drill-down. GO_CANDIDATE is still not deployment approval for a release.

**Where is the EvalSutra AI logo and brand kit?** The Drive amber kit lives in assets/brand with 67 files. Pages ships a /brand/ page with downloads, contrast numbers, geometry, and usage rules. The header logo is inline SVG and stays visible with JavaScript off. Mix uses a deep header and a paper reading area. Forks should use their own name.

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
