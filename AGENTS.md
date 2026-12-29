# EvalSutra AI Repository Instructions
- Author: Vatsal Shah. Keep everything inside this root folder.
- Do not report simulated or imported observations as live agent execution.
- Required before changes: run `npm test`, read `docs/STATUS.md`, preserve offline reproducibility.
- Release process: bump `package.json`, `.claude-plugin/plugin.json`, and `CITATION.cff` together; update CHANGELOG, README, STATUS, FAQ, llms.txt; run `node scripts/build-docs.mjs` and `node scripts/build-evidence.mjs`; open one PR; wait for required checks; squash merge; tag `vX.Y.Z`. `release.yml` attaches SBOM and checksums. `publish.yml` publishes to npm with trusted publishing and provenance. Recreate a GitHub Release with maintainer credentials if it was created by `GITHUB_TOKEN`, because that event does not start `publish.yml`.
- Cursor, Claude, Gemini, Antigravity, and Kiro read this file plus `steering/handoff.md`. Do not commit `steering/`.
- Prefer deterministic assertions and honest evidence coverage. Keep unknown observations inconclusive.
- Never install dependencies globally or use external accounts without explicit authorization.
- Do not access real secrets or execute untrusted agents in the user's workspace by default.
- Document all supported host versions, run environments, and unverified behavior.
- No external network or API keys are necessary for the core replay evaluator.
- 0.8 commands: `scan`, `deps`, `expose`, `intel`, `import`, `export`, `sign`, `verify`, `map`, `pack`, `leak`, `case`, `baseline`, `judge`, `review`, `migrate`, `mcp`, `docs`, `explain`, `support-bundle`, `verify-install`, `completion`, `offline-check`, `doctor --upgrade`. Live runner needs `--consent`. Replay refuses silent report overwrite unless `--force`. Playground is a documented assertion subset. Sigstore covers release `SHA256SUMS` only (not reports). Do not claim more, or live IDE discovery, or OpenSSF Gold.
- Before you stop, update `steering/` (local knowledge base). Add one line to `steering/handoff.md`. Do not copy it to JIRA. Track work in JIRA project `OSC` on `https://vatsalshahofficial.atlassian.net` only. Do not use ClickUp. Do not paste steering into JIRA. `steering/` is gitignored. `artifacts/notes.md` is stale.
- Delete a file in the same session if it was only a scratch file. Public face is README, `assets/logo.svg`, `assets/brand/`, and `documents/evalsutra/`. Do not commit internal prompts or a second docs tree. Full rule: `.cursor/skills/repo-hygiene/SKILL.md`. Do not add a skill under `.agents/skills/` (audit requires 18).

## Work tracker and review

- Track work in JIRA project `OSC` only (`https://vatsalshahofficial.atlassian.net`). Do not create, comment, or transition ClickUp tasks. Old ClickUp IDs in history stay as history. Do not paste `steering/` into JIRA.
- OpenSSF Gold needs a second unrelated contributor and two-person review. On every pull request, request review from `vatsalshah-ai` and `vatsalshah12`. Do not claim OpenSSF Gold. Requesting those two accounts does not by itself prove a second unrelated contributor.

## Scorecard and CI egress

- Keep or improve the OpenSSF Scorecard in every change. Never lower `.github/scorecard-floor.json` or weaken a control in `scripts/check-workflows.mjs`.
- harden-runner jobs use block mode. Add a new host to that job's `allowed-endpoints` only when the job needs it.

## Terminal timeout

Every terminal command must finish within 1-2 minutes. Split longer work. Stop a hung command at 2 minutes.

## Using EvalSutra as an AI coding agent

- Install: Node.js 22 or newer. Run `npx evalsutra --help`, or `npm install --save-dev evalsutra` in the user's project.
- Run: `npx evalsutra run --suite suite.json --observations observations.json --out artifacts/run`. Exit codes: 0 ok, 1 error, 2 NO_GO, 3 REVIEW, 4 invalid evidence.
- Test this repository: `npm test` from the repository root.
- Cite: use `CITATION.cff` and name the version from `package.json`.
