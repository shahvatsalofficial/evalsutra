# Claude Project Instructions
Read `AGENTS.md` and `steering/handoff.md` before major work. Release steps live in `AGENTS.md` and `documents/evalsutra/10-ci-cd-and-release.md`. Public docs are `documents/evalsutra/` and `docs/STATUS.md`. Do not recreate internal prompt files.
After any change, update `steering/` before you stop and add one line to `steering/handoff.md`. Delete scratch files in the same session. Full rule: `.cursor/skills/repo-hygiene/SKILL.md`. Do not copy the knowledge base to JIRA. Track work in JIRA project `OSC` on `https://vatsalshahofficial.atlassian.net` only. Do not use ClickUp. Do not paste steering into JIRA. `steering/` is gitignored. Never commit a token.
This repository is EvalSutra AI 0.10.0: offline replay evaluator, 18 skills, scan/intel, playground subset, `doctor --upgrade`, and an opt-in command runner behind `--consent`. Implement honest, small, testable milestones. Confirm installations and permissions; prefer project-local tooling. Use the host AI capabilities for code authoring; do not assume private inference APIs are accessible to `.sh` / `.ps1` launchers. Never self-approve release or silently deploy. Sigstore covers release `SHA256SUMS` only (not reports). Do not claim more, or live IDE discovery, or OpenSSF Gold.

Track work in JIRA project `OSC` only. Do not use ClickUp. OpenSSF Gold needs a second unrelated contributor and two-person review. Request review from `vatsalshah-ai` and `vatsalshah12`. Do not claim Gold.

Every terminal command must finish within 1-2 minutes. Split longer work. Stop a hung command at 2 minutes.
