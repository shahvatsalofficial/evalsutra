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

Search Console and Bing verification need owner tokens. Do not commit a fake token.

1. Add the URL-prefix property `https://shahvatsalofficial.github.io/evalsutra/` in Google Search Console and choose the HTML file method.
2. Put the file name, such as `google0123456789abcdef.html`, in `verification.google` in `data/seo.json`.
3. In Bing Webmaster Tools, choose the XML file method and put the code from `BingSiteAuth.xml` in `verification.bing`.
4. Run `node scripts/build-docs.mjs` and `node scripts/check-seo.mjs`, then open a pull request. The next Pages deploy serves both files.
5. After the Pages deploy, press Verify in Google Search Console and in Bing Webmaster Tools.
6. Submit `https://shahvatsalofficial.github.io/evalsutra/sitemap.xml` in both.

IndexNow needs no owner step. Its key in `data/seo.json` is public by design.
