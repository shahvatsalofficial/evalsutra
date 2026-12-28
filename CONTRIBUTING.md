# Contributing

Thank you for improving EvalSutra AI, created by Vatsal Shah. Node.js 22+ is required. There is no `npm install` step: the package has zero dependencies.

## Set up in 3 commands

```bash
git clone https://github.com/shahvatsalofficial/evalsutra.git
cd evalsutra
npm test
```

Then `npm run validate` and `node packages/cli/evalsutra.mjs audit` (`evalsutra audit`).

## Code map

| Path | Role |
|---|---|
| `packages/cli` | command line and skill installer |
| `packages/core` | evaluator, trace, capsule, JSON Schema check |
| `packages/reporters` | HTML, Markdown, JUnit |
| `packages/audit` | 29-check self-audit |
| `.agents/skills` | canonical 18 skills; `skills/` is the matching copy |
| `schemas/` | JSON Schema files for suite, observations, trace, report, capsule, policy |
| `tests/` | `node:test` files |
| `documents/evalsutra/` | public docs; HTML is generated |

## Add an assertion

1. Add the name in `packages/core/evaluate.mjs` (`ASSERTION_TYPES`, `validateSuite`, `evaluateAssertion`).
2. Add pass, fail, and missing-evidence rows to `KNOWN` in `packages/audit/audit.mjs`.
3. Add tests under `tests/`.
4. Document the assertion in `documents/evalsutra/02-functional-specification.md` and `04-technical-reference.md`.

## Add a skill

Do not add a 19th skill unless the audit count, catalog, and both skill trees change together. A skill lives in `.agents/skills/evalsutra-<name>/SKILL.md` and must be copied to `skills/`. Frontmatter `name` must match the folder. Required sections: Objective, Procedure, Contract, Stop conditions.

## Security checks

`npm run check:lint`, `npm run check:pinned`, `npm run check:scorecard` and `npm run check:security` run offline. Property tests need their locked tool once: `npm ci --prefix fuzz --ignore-scripts`, then `npm run check:fuzz`.

## Run the audit

```bash
node packages/cli/evalsutra.mjs audit
```

A clean tree prints `"verdict": "PASS"`. The audit is a self-check, not a third-party certification.

## Dependabot updates

Dependabot opens weekly grouped pull requests. Auto-merge runs only for `dependabot[bot]`, and only for safe patch or minor updates after required checks pass. A major update, a failed check, or a change outside manifests and workflow files waits for a person. You can still merge, rebase, or close that pull request. `@dependabot rebase` still works. Set repository variable `AUTOMERGE_ENABLED=false` to stop auto-merge.

## Pull requests

- Open an issue first for behaviour changes.
- Keep the change small. Add a test that fails before the fix.
- Run `npm test`, `npm run check:docs`, `npm run check:community`, and the audit.
- Sign every commit: `Signed-off-by: Your Name <email>` (Developer Certificate of Origin). This project uses DCO, not a CLA.
- Never submit real secrets, private traces, or unlicensed benchmarks.
- Security reports go through [SECURITY.md](SECURITY.md), not a public issue.

Response-time goal: first reply on a new issue within 7 days. This is a single-maintainer project, so the goal is not a guarantee.

See also [Contributor handbook](documents/evalsutra/12-contributor-handbook.md) and [GOVERNANCE.md](GOVERNANCE.md).
