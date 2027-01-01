# How we compare

EvalSutra is an offline evidence gate. Other tools often run live agents or host dashboards. Use them together when you need both.

Choose EvalSutra if you already have recorded runs and want an offline, keyless release gate. Benchmark result: 104 of 104 known-answer cases correct.

<!--@compare-->

## Where other tools win

| Tool | Has and EvalSutra does not | Choose them if |
|---|---|---|
| promptfoo | Runs live models, Model-as-judge scoring, Hosted dashboard, Red teaming | you want to run live prompt and model matrices, red-team a model, or use a hosted UI |
| DeepEval | Runs live models, Model-as-judge scoring, Hosted dashboard, RAG metrics | you work in Python and want ready-made metrics that call a model judge |
| Inspect AI | Runs live models, Model-as-judge scoring | you need a full harness that runs models and agents inside the evaluation |
| lm-evaluation-harness | Runs live models, Academic benchmarks | you want to score a language model on standard academic benchmarks |
| Ragas | Runs live models, Model-as-judge scoring, RAG metrics | you mainly score retrieval-augmented answers with model judges |
| Langfuse | Hosted dashboard, Tracing, Model-as-judge scoring | you want hosted traces, prompt management and team dashboards |
| Phoenix | Tracing, Hosted dashboard, Model-as-judge scoring | you want an observability UI to explore traces and embeddings |

## All facts

| Tool | Benchmark result | Licence | Package size | Offline by default | Last release | Supported OS |
|---|---|---|---|---|---|---|
| EvalSutra AI | 104 of 104 | Apache-2.0 | 9.9 MB | yes | 2026-12-29 | Windows, macOS, Linux (Node.js) |
| promptfoo | not measured | MIT | 36.5 MB | no | 2026-12-13 | Windows, macOS, Linux (Node.js) |
| DeepEval | not measured | Apache-2.0 | 2.7 MB | no | 2026-12-01 | Windows, macOS, Linux (Python) |
| Inspect AI | not measured | MIT | 36.3 MB | no | 2026-12-29 | Windows, macOS, Linux (Python) |
| lm-evaluation-harness | not measured | MIT | 9.1 MB | no | 2026-08-31 | Windows, macOS, Linux (Python) |
| Ragas | not measured | Apache-2.0 | 471 KB | no | 2026-11-14 | Windows, macOS, Linux (Python) |
| Langfuse | not measured | MIT | 807 KB | no | 2026-12-29 | Windows, macOS, Linux (Python) |
| Phoenix | not measured | Elastic-2.0 | 9.3 MB | no | 2026-12-29 | Windows, macOS, Linux (Python) |

Public product facts. Package size is the size the registry reports for the package alone, without its dependencies. Offline means the default documented use needs no model provider or hosted service. Feature and offline facts are curated from each project site and rechecked by the scheduled refresh.

## Features

| Tool | Features |
|---|---|
| EvalSutra AI | Grades recorded runs, Release gate, Regression comparison, CI use, AI editor skills |
| promptfoo | Runs live models, Model-as-judge scoring, Hosted dashboard, CI use, Red teaming |
| DeepEval | Runs live models, Model-as-judge scoring, Hosted dashboard, CI use, RAG metrics |
| Inspect AI | Runs live models, Model-as-judge scoring, CI use |
| lm-evaluation-harness | Runs live models, Academic benchmarks |
| Ragas | Runs live models, Model-as-judge scoring, RAG metrics |
| Langfuse | Hosted dashboard, Tracing, Model-as-judge scoring |
| Phoenix | Tracing, Hosted dashboard, Model-as-judge scoring |

## Download the data

- [compare.json](assets/compare.json)
- [compare.csv](assets/compare.csv)

## How to reproduce

> The EvalSutra benchmark result comes from `benchmarks/results.json`. Run `node scripts/run-benchmarks.mjs --check` to recompute it, and `node scripts/build-compare.mjs --check` to confirm this page matches `data/compare.json`. See the [benchmarks](25-benchmarks.md) page for the method.

## Sources and dates

Updated 2027-01-01. A scheduled workflow refreshes these facts and opens a pull request. CI fails when a fact is more than 120 days old.

| Tool | Fact | Source | Checked |
|---|---|---|---|
| EvalSutra AI | Benchmark result | [benchmarks/results.json](https://github.com/shahvatsalofficial/evalsutra/blob/main/benchmarks/results.json) | 2027-01-01 |
| EvalSutra AI | Licence | [source](https://www.npmjs.com/package/evalsutra) | 2027-01-01 |
| EvalSutra AI | Package size | [source](https://www.npmjs.com/package/evalsutra) | 2027-01-01 |
| EvalSutra AI | Offline by default | [source](https://github.com/shahvatsalofficial/evalsutra) | 2027-01-01 |
| EvalSutra AI | Last release | [source](https://www.npmjs.com/package/evalsutra) | 2027-01-01 |
| EvalSutra AI | Supported OS | [source](https://www.npmjs.com/package/evalsutra) | 2027-01-01 |
| EvalSutra AI | Features | [source](https://github.com/shahvatsalofficial/evalsutra) | 2027-01-01 |
| promptfoo | Benchmark result | [scripts/compare-facts.mjs](https://github.com/shahvatsalofficial/evalsutra/blob/main/scripts/compare-facts.mjs) | 2027-01-01 |
| promptfoo | Licence | [source](https://www.npmjs.com/package/promptfoo) | 2027-01-01 |
| promptfoo | Package size | [source](https://www.npmjs.com/package/promptfoo) | 2027-01-01 |
| promptfoo | Offline by default | [source](https://www.promptfoo.dev/) | 2027-01-01 |
| promptfoo | Last release | [source](https://www.npmjs.com/package/promptfoo) | 2027-01-01 |
| promptfoo | Supported OS | [source](https://www.npmjs.com/package/promptfoo) | 2027-01-01 |
| promptfoo | Features | [source](https://www.promptfoo.dev/) | 2027-01-01 |
| DeepEval | Benchmark result | [scripts/compare-facts.mjs](https://github.com/shahvatsalofficial/evalsutra/blob/main/scripts/compare-facts.mjs) | 2027-01-01 |
| DeepEval | Licence | [source](https://pypi.org/project/deepeval/) | 2027-01-01 |
| DeepEval | Package size | [source](https://pypi.org/project/deepeval/) | 2027-01-01 |
| DeepEval | Offline by default | [source](https://deepeval.com) | 2027-01-01 |
| DeepEval | Last release | [source](https://pypi.org/project/deepeval/) | 2027-01-01 |
| DeepEval | Supported OS | [source](https://pypi.org/project/deepeval/) | 2027-01-01 |
| DeepEval | Features | [source](https://deepeval.com) | 2027-01-01 |
| Inspect AI | Benchmark result | [scripts/compare-facts.mjs](https://github.com/shahvatsalofficial/evalsutra/blob/main/scripts/compare-facts.mjs) | 2027-01-01 |
| Inspect AI | Licence | [source](https://pypi.org/project/inspect-ai/) | 2027-01-01 |
| Inspect AI | Package size | [source](https://pypi.org/project/inspect-ai/) | 2027-01-01 |
| Inspect AI | Offline by default | [source](https://inspect.aisi.org.uk/) | 2027-01-01 |
| Inspect AI | Last release | [source](https://pypi.org/project/inspect-ai/) | 2027-01-01 |
| Inspect AI | Supported OS | [source](https://pypi.org/project/inspect-ai/) | 2027-01-01 |
| Inspect AI | Features | [source](https://inspect.aisi.org.uk/) | 2027-01-01 |
| lm-evaluation-harness | Benchmark result | [scripts/compare-facts.mjs](https://github.com/shahvatsalofficial/evalsutra/blob/main/scripts/compare-facts.mjs) | 2027-01-01 |
| lm-evaluation-harness | Licence | [source](https://pypi.org/project/lm-eval/) | 2027-01-01 |
| lm-evaluation-harness | Package size | [source](https://pypi.org/project/lm-eval/) | 2027-01-01 |
| lm-evaluation-harness | Offline by default | [source](https://github.com/EleutherAI/lm-evaluation-harness) | 2027-01-01 |
| lm-evaluation-harness | Last release | [source](https://pypi.org/project/lm-eval/) | 2027-01-01 |
| lm-evaluation-harness | Supported OS | [source](https://pypi.org/project/lm-eval/) | 2027-01-01 |
| lm-evaluation-harness | Features | [source](https://github.com/EleutherAI/lm-evaluation-harness) | 2027-01-01 |
| Ragas | Benchmark result | [scripts/compare-facts.mjs](https://github.com/shahvatsalofficial/evalsutra/blob/main/scripts/compare-facts.mjs) | 2027-01-01 |
| Ragas | Licence | [source](https://pypi.org/project/ragas/) | 2027-01-01 |
| Ragas | Package size | [source](https://pypi.org/project/ragas/) | 2027-01-01 |
| Ragas | Offline by default | [source](https://docs.ragas.io) | 2027-01-01 |
| Ragas | Last release | [source](https://pypi.org/project/ragas/) | 2027-01-01 |
| Ragas | Supported OS | [source](https://pypi.org/project/ragas/) | 2027-01-01 |
| Ragas | Features | [source](https://docs.ragas.io) | 2027-01-01 |
| Langfuse | Benchmark result | [scripts/compare-facts.mjs](https://github.com/shahvatsalofficial/evalsutra/blob/main/scripts/compare-facts.mjs) | 2027-01-01 |
| Langfuse | Licence | [source](https://pypi.org/project/langfuse/) | 2027-01-01 |
| Langfuse | Package size | [source](https://pypi.org/project/langfuse/) | 2027-01-01 |
| Langfuse | Offline by default | [source](https://langfuse.com) | 2027-01-01 |
| Langfuse | Last release | [source](https://pypi.org/project/langfuse/) | 2027-01-01 |
| Langfuse | Supported OS | [source](https://pypi.org/project/langfuse/) | 2027-01-01 |
| Langfuse | Features | [source](https://langfuse.com) | 2027-01-01 |
| Phoenix | Benchmark result | [scripts/compare-facts.mjs](https://github.com/shahvatsalofficial/evalsutra/blob/main/scripts/compare-facts.mjs) | 2027-01-01 |
| Phoenix | Licence | [source](https://pypi.org/project/arize-phoenix/) | 2027-01-01 |
| Phoenix | Package size | [source](https://pypi.org/project/arize-phoenix/) | 2027-01-01 |
| Phoenix | Offline by default | [source](https://arize.com/docs/phoenix/) | 2027-01-01 |
| Phoenix | Last release | [source](https://pypi.org/project/arize-phoenix/) | 2027-01-01 |
| Phoenix | Supported OS | [source](https://pypi.org/project/arize-phoenix/) | 2027-01-01 |
| Phoenix | Features | [source](https://arize.com/docs/phoenix/) | 2027-01-01 |
