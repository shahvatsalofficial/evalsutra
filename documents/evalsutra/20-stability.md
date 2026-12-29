# Stability contract

Report `schemaVersion` is 2. Suite `schemaVersion` is 1.

## What stays compatible

- `verify-report` recomputes `reportDigest` from `{ metrics, cases, releaseGate }`.
- A 0.6-shaped report without an `environment` block still verifies.
- `migrate` upgrades a schemaVersion 1 document.

## Deprecation

A breaking report or suite change needs a CHANGELOG line, a schema bump, and a migrate path. Old reports from released 0.x versions must still verify or the release notes must say they do not.

## Upgrade check

```bash
npx evalsutra verify-report --in report.json
npx evalsutra migrate --in old.json
npx evalsutra doctor --upgrade
```

Golden demo reports for every released version from 0.3.0 through 0.10.0 live in `fixtures/reports/` and must verify.
