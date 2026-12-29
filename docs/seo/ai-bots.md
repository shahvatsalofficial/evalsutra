# AI crawler rules

Default: Allow search and citation bots. Training bots are an owner choice.

| Bot | Purpose | Rule | Why |
|---|---|---|---|
| GPTBot | training | Allow | Owner choice: allow training so models can learn about the project. |
| OAI-SearchBot | search | Allow | Search and citation in ChatGPT search. |
| ClaudeBot | training | Allow | Owner choice: allow training so models can learn about the project. |
| Claude-SearchBot | search | Allow | Search and citation in Claude. |
| PerplexityBot | search | Allow | Search and citation in Perplexity. |
| Google-Extended | training | Disallow | Owner choice: opt out of Gemini training. Google Search indexing is not affected. |

Generated from `data/ai-bots.json`. `scripts/pages-extra.mjs` writes the same rules to Pages `robots.txt`. Crawlers read `robots.txt` only at the host root, so on a project site this file is advisory.
