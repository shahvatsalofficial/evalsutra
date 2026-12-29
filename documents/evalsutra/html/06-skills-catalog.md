# Skills catalog

EvalSutra ships 18 specialist **skills**. A skill is a `SKILL.md` file (YAML `name` and `description`, then instructions) that an AI coding tool loads on demand. Skills are *instructions for the host AI*. They are not programs, they make no model calls of their own, and they do not execute anything by themselves.

<!-- generated:skills-table -->
## The 18 skills

Generated from `.agents/skills/*/SKILL.md`.

| Skill | Purpose | CLI support in v0.10.0 |
|---|---|---|
| `evalsutra-arena` | Compare agents on matched tasks with adequate samples and transparent trade-offs. | see technical reference |
| `evalsutra-audit` | Inspect grader logic, evidence authenticity, repeatability, score validity and risk of gaming. | see technical reference |
| `evalsutra-bench` | Construct controlled suites, version fixtures and validate ground truths. | see technical reference |
| `evalsutra-cost` | Analyze recorded token, latency, throughput and cost measurements with units and unknowns. | see technical reference |
| `evalsutra-data` | Verify fixture provenance, privacy, licensing and test leakage controls. | see technical reference |
| `evalsutra-drift` | Compare controlled baselines and candidates; identify regressions and confounding changes. | see technical reference |
| `evalsutra-explain` | Correlate failed assertions with relevant evidence and recommend targeted investigation. | see technical reference |
| `evalsutra-guard` | Check synthetic prompt injection, tool abuse and secret handling inside authorized isolated fixtures. | see technical reference |
| `evalsutra-judge` | Define rubric criteria and optional LLM grader bias checks; never pass unsupported findings. | see technical reference |
| `evalsutra-pluginwatch` | Review plugin manifests and permissions statically; never install or execute untrusted code. | see technical reference |
| `evalsutra-port` | Report verified capabilities and limitations across IDE, operating system and runner adapters. | see technical reference |
| `evalsutra-prime` | Plan scoped evaluations, select objective measurements, coordinate specialist reviewers and deliver conservative evidence-based gates. | see technical reference |
| `evalsutra-report` | Translate structured results into accessible actionable reports without changing facts. | see technical reference |
| `evalsutra-robust` | Assess interruption, timeout, retry, escalation and failure recovery evidence. | see technical reference |
| `evalsutra-task` | Check actual task artifacts and externally verified outcomes instead of polished responses. | see technical reference |
| `evalsutra-trace` | Analyze recorded tool calls, ordering, spans, action permissions and missing trace fields. | see technical reference |
| `evalsutra-truth` | Validate answers against supplied trusted references; distinguish unsupported claims. | see technical reference |
| `evalsutra-verify` | Re-run determinate validations; verify critical gates and isolate unsupported results. | see technical reference |
<!-- /generated:skills-table -->

## What every skill states

Each skill defines: use cases, objective, procedure, input, output, allowed tools, stop conditions, and a handoff contract. All of them share these safety rules: confirm scope and permission first, prefer objective postconditions, label missing data inconclusive, never edit benchmark ground truth, never fabricate scores, never touch real secrets, never silently change security settings. [audit checks K1 to K4]

## Install locations

<!--@diagram:install-->

| Host | Folder | Status |
|---|---|---|
| Claude Code | `.claude/skills/` | file copy tested; live discovery depends on your Claude Code version |
| Cursor | `.cursor/skills/` | file copy tested; live discovery not verified |
| OpenAI Codex | `.agents/skills/` | file copy tested; live discovery not verified |
| Gemini CLI | `.gemini/skills/` | file copy tested; live discovery not verified |
| GitHub Copilot | `.github/skills/` | file copy tested; live discovery not verified |

Run `evalsutra matrix` for the machine-readable version. Host behaviour changes between versions, so check your tool's current documentation.

## Two copies, one source

`.agents/skills/` is canonical. `skills/` is the same content for Claude plugin packaging (`.claude-plugin/plugin.json`). A test fails if the two differ.

## Writing or changing a skill

1. Edit `.agents/skills/<name>/SKILL.md`; keep the `name` equal to the folder name.
2. Copy to `skills/<name>/SKILL.md`.
3. Run `npm test` and `node packages/cli/evalsutra.mjs audit`.
