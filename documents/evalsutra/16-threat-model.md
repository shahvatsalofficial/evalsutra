# Threat model

EvalSutra reads local JSON and writes reports. Default replay sends nothing.

## What leaves the machine

Nothing, unless you opt in:

- `evalsutra intel update --network` downloads a signed bundle, then writes only after verify.
- `evalsutra run --runner command --consent` runs a command in a temporary folder.

## Threats and controls

| Threat | Control | Test |
|---|---|---|
| Hidden network call in default packages | `evalsutra offline-check` and audit S4 | `tests/leftovers-07.test.mjs` F1 |
| Secret printed in a report or bundle | redact + `support-bundle` | F10 support-bundle redacts a planted key |
| Partial or silent report overwrite | atomic write, refuse overwrite | F4 atomicWrite refuses silent overwrite |
| Tampered report | `reportDigest` recompute | `verify-report` |
| Path escape on skill install | project-only paths, symlink guard | installer tests |
| Hostile JSON crash | validate and fuzz | F5 hostile CLI inputs |
| Weak evidence treated as pass | source-type rules | evaluation tests |

## Data inventory

| Data | Read | Write | Trusted? |
|---|---|---|---|
| Suite and observations | yes | no | untrusted input |
| Reports and capsules | yes | yes | output, digest-checked |
| Intel bundle | yes | opt-in update | signed, verified offline |
| Skills | yes | install copy | instruction files only |

See also [Security and legal](07-security-and-legal.md). `GO_CANDIDATE` is not deployment approval.

## Limits

- Repro capsules are hashed but not signed.
- The opt-in command runner starts the command you name with your own user rights.
