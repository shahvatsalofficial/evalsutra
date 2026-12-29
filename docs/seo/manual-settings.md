# Manual GitHub settings

These have no public write API from this repo. Owner steps, not merge gates.

## Social preview

1. Open https://github.com/shahvatsalofficial/evalsutra/settings
2. Social preview → Edit → upload `assets/brand/png/github-social-preview-1280x640.png`

## MCP Registry

`server.json` and the `mcpName` field in `package.json` are ready. After a release that carries `mcpName`, run `mcp-publisher login github` and `mcp-publisher publish` from the repository root.

## Search Console

Search Console and Bing verification need owner tokens. Do not commit a fake token. After the owner adds a property, commit the verification file they download.

`scripts/check-seo.mjs` reports when the live GitHub card is still the default. That check is report-only.
