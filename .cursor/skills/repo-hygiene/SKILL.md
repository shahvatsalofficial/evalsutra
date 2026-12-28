---
name: repo-hygiene
description: Keep the EvalSutra public repository free of scratch files. Use when creating files, finishing a task, or editing README, docs, or GitHub Pages.
---

# Repo hygiene

The public tree is the product. Claude, Cursor, Antigravity, Kiro, Codex, and Gemini follow this in the same session they create a file.

## Delete when the job is done

Delete a file in the same session if it was only a means to an end:

- Scratch notes, one-off prompts, duplicate knowledge bases, JIRA dumps, draft roadmaps, `notes*.md`, `TODO` dumps, unused assets, generated files that are not part of the shipped site.
- A file you created, used, and that no command, test, or public page imports.

Keep a file only when a user, a test, the CLI, the docs site, or the README still needs it.

`steering/` is the local handoff. It is gitignored. Never copy it into the public tree or into JIRA. Track work in JIRA project `OSC` on `https://vatsalshahofficial.atlassian.net` only. Do not use ClickUp. Do not paste steering into JIRA.

## Public surface

README, `assets/logo.svg`, `assets/brand/`, and `documents/evalsutra/html/` are the face of the repo.

- Brand kit comes from the owner Drive folder for EvalSutra AI. `assets/logo.svg` is the mark. README uses `assets/brand/svg/logo-horizontal-light.svg` and `logo-horizontal-dark.svg`. The docs build copies the mark, favicon, and social preview onto the site. Do not invent a second mark.
- README leads with that logo, a one-line promise, badges, and the shortest path to a real command. No keyword dumps. No "starter" or "master prompt" language.
- Do not commit internal agent prompts, plugin shopping lists, or a second architecture doc. Product truth lives in `documents/evalsutra/` and `docs/STATUS.md`.
- Do not add a skill under `.agents/skills/` unless it is one of the 18 product skills. A hygiene or editor skill goes in `.cursor/skills/`, `.kiro/steering/`, or `.agent/rules/`.

## Before you stop

1. `git status` shows no scratch file you meant to delete.
2. If you changed the doc generator or the logo, run `node scripts/build-docs.mjs` so committed HTML matches.
3. Add one line to `steering/handoff.md`. Do not commit `steering/`.
