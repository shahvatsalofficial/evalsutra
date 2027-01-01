# Launch and growth

Public growth numbers, share cards and the optional Checked with EvalSutra badge. This site has no tracking.

## Growth

Counts come from `data/growth.json`, refreshed weekly from the GitHub and npm APIs.

<!--@growth-->

| Date | Stars | Forks | Clones (14 days) | npm downloads (7 days) |
|---|---|---|---|---|
| 2026-12-28 | 7 | 0 | 1524 | 1253 |

## Share cards

One card for the release and one for each report type. Each shows 104 of 104 known-answer cases from `benchmarks/results.json`.

- [Release 0.10.0 card](assets/cards/release.svg)
- [JSON report card](assets/cards/json.svg)
- [Markdown report card](assets/cards/markdown.svg)
- [HTML report card](assets/cards/html.svg)
- [JUnit report card](assets/cards/junit.svg)

## Checked with EvalSutra badge

Off by default. Plain text, no link, no tracking and no network call.

```bash
evalsutra report --in artifacts/run/report.json --format badge
evalsutra report --in artifacts/run/report.json --format md --badge
```

## Search and sharing

Every page has its own title, description, canonical URL and 1200 by 630 share image. Structured data repeats the text you can read on the page. Each page stays under 300 KB without images.

- [https://shahvatsalofficial.github.io/evalsutra/](https://shahvatsalofficial.github.io/evalsutra/)
- [https://shahvatsalofficial.github.io/evalsutra/brand/](https://shahvatsalofficial.github.io/evalsutra/brand/)
- [https://shahvatsalofficial.github.io/evalsutra/compare/](https://shahvatsalofficial.github.io/evalsutra/compare/)
- [https://shahvatsalofficial.github.io/evalsutra/architecture/](https://shahvatsalofficial.github.io/evalsutra/architecture/)
- [https://shahvatsalofficial.github.io/evalsutra/benchmarks/](https://shahvatsalofficial.github.io/evalsutra/benchmarks/)
- [https://shahvatsalofficial.github.io/evalsutra/faq/](https://shahvatsalofficial.github.io/evalsutra/faq/)

The [sitemap](https://shahvatsalofficial.github.io/evalsutra/sitemap.xml) lists every page. After each deploy an IndexNow ping tells search engines that pages changed. Settings live in `data/seo.json`.

Sutra family: [ArchSutra](https://github.com/shahvatsalofficial/archsutra-ai), [GovernSutra](https://github.com/shahvatsalofficial/governsutra-ai), [IntentSutra](https://github.com/shahvatsalofficial/intentsutra-ai), [PramanaSutra](https://github.com/shahvatsalofficial/pramanasutra-ai), [VigilSutra](https://github.com/shahvatsalofficial/vigilsutra).

## Watchlist

- [Release gates versus dashboards](15-how-it-works.md)
- [SBOM and signed checksums for CLI tools](19-security-glance.md)
- [Skill and MCP install safety in AI editors](06-skills-catalog.md)
- [New agent security standards such as OWASP agentic guidance](07-security-and-legal.md)
- [Agent evals that treat missing proof as a pass](11-faq-and-glossary.md)
- [Secret leakage in shared agent traces](16-threat-model.md)
- [Model-judge bias](02-functional-specification.md)
- [Offline and air-gapped evaluation](22-offline-install.md)
- [Tool-call traces that claim success after a failed call](14-real-world-scenarios.md)
- [Regression comparison with too little data](04-technical-reference.md)
