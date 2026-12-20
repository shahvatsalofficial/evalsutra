# JSON Schemas

EvalSutra ships JSON Schema files for the six public documents:

| File | Document |
|---|---|
| `suite.schema.json` | suite passed to `validate` and `run` |
| `observations.schema.json` | recorded observations |
| `trace.schema.json` | `trace analyze --input` |
| `report.schema.json` | `report.json` written by `run` |
| `capsule.schema.json` | `manifest.json` inside a repro capsule |
| `policy.schema.json` | `gate --policy` |

`evalsutra validate --suite suites/demo.json` checks the suite against both the runtime rules and `suite.schema.json`. Other kinds: `evalsutra validate --kind observations --in examples/demo-observations.json`.

The runtime evaluator still applies extra rules that JSON Schema cannot express, such as the regex safety guard and kebab-case uniqueness. A schema pass is necessary, not sufficient.
