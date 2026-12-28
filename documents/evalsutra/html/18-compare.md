# How we compare

EvalSutra is an offline evidence gate. Other tools often run live agents or host dashboards. Use them together when you need both.

| Tool | Choose them if | Choose EvalSutra if |
|---|---|---|
| promptfoo | live prompt matrices and hosted UI | offline, keyless replay on recorded evidence |
| DeepEval | Python metrics and live model calls | offline, keyless replay on recorded evidence |
| Inspect AI | full eval harness that runs models | offline, keyless replay on recorded evidence |
| Ragas | RAG scoring with model judges | offline, keyless replay on recorded evidence |
| Langfuse | hosted traces and dashboards | offline, keyless replay on recorded evidence |
| Phoenix | observability UI | offline, keyless replay on recorded evidence |

EvalSutra can import some recorded traces (`evalsutra import`). It does not replace a live runner. Numbers on this page are product facts from `data/compare.json`, dated 2026-12-23, not a speed benchmark. Download: `data/compare.json` and `data/compare.csv`. Known-answer grader counts live on the [benchmarks](25-benchmarks.md) page.

Rival tools win on live runs and hosted dashboards. EvalSutra wins on offline, keyless replay and honest inconclusive results.
