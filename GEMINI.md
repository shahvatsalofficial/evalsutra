# Gemini CLI and Antigravity guidance
Follow `AGENTS.md` and `steering/handoff.md`. Release steps live in `AGENTS.md` and `documents/evalsutra/10-ci-cd-and-release.md`. Public docs are `documents/evalsutra/` and `docs/STATUS.md`. Portable product skills are in `.agents/skills/` (exactly 18). The hygiene rule is `.cursor/skills/repo-hygiene/SKILL.md`, also in `.agent/rules/repo-hygiene.md`. Validate discovery in your installed Gemini CLI or Antigravity version. Avoid any additional AI key for local replay evaluations.

After any change, update `steering/` before you stop, add one line to `steering/handoff.md`, and delete scratch files from the same session. Do not copy the knowledge base to JIRA. Track work in JIRA project `OSC` on `https://vatsalshahofficial.atlassian.net` only. Do not use ClickUp. Do not paste steering into JIRA. `steering/` is gitignored. Never commit a token.

Track work in JIRA project `OSC` only. Do not use ClickUp. OpenSSF Gold needs a second unrelated contributor and two-person review. Request review from `vatsalshah-ai` and `vatsalshah12`. Do not claim Gold.

Every terminal command must finish within 1-2 minutes. Split longer work. Stop a hung command at 2 minutes.
