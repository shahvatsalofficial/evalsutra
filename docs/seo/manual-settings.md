# Manual GitHub settings

These have no public write API from this repo. Owner steps, not merge gates.

## Social preview

1. Open https://github.com/shahvatsalofficial/evalsutra/settings
2. Social preview → Edit → upload `assets/brand/png/github-social-preview-1280x640.png`

## MCP Registry

`server.json` and the `mcpName` field in `package.json` are ready. The version in `server.json` must already be on npm.

1. Download `mcp-publisher` for your system from the modelcontextprotocol/registry releases on GitHub and put it on `PATH`.
2. From the repository root, run `mcp-publisher validate`.
3. Run `mcp-publisher login github` and sign in as `shahvatsalofficial`.
4. Run `mcp-publisher publish`.
5. Repeat these steps after each release so the listing shows the new version.

## Search Console

`verification.google` in `data/seo.json` is `googlebc7d94ae7963f4ac.html`. The build writes that file to the Pages root. Do not commit a fake token. `verification.bing` stays empty because Bing is imported from Search Console.

1. Wait until `https://shahvatsalofficial.github.io/evalsutra/googlebc7d94ae7963f4ac.html` returns the verification line.
2. In Google Search Console, open the URL-prefix property `https://shahvatsalofficial.github.io/evalsutra/` and press Verify.
3. In Bing Webmaster Tools, import the verified property from Google. Do not add a separate `verification.bing` code.
4. Submit `https://shahvatsalofficial.github.io/evalsutra/sitemap.xml` in both.

IndexNow needs no owner step. Its key in `data/seo.json` is public by design.
