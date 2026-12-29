// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT, runScript, withCopy } from './helpers/copy-repo.mjs';
import { seoConfig, canonicalUrl, cardName, renderSitemap, render404, verificationFiles, indexNowBody } from '../scripts/seo-lib.mjs';
import { cardPng, cardMatches } from '../scripts/page-card.mjs';
import { ping, siteFiles } from '../scripts/indexnow.mjs';
import { summarise } from '../scripts/lighthouse-report.mjs';
import { syncFaqPage } from '../scripts/build-reference.mjs';

const PATHS = ['data/seo.json', 'docs/seo', 'README.md', '.github/repo-metadata.json', '.github/workflows/pages.yml', '.github/workflows/report-only.yml', 'documents/evalsutra/html', 'documents/evalsutra/evidence', 'documents/evalsutra/site-root'];
const PAGE = 'documents/evalsutra/html/05-user-guide.html';

test('OSC-79 SEO check passes clean and fails on each planted fault', () => {
  const clean = runScript('scripts/check-seo.mjs');
  assert.equal(clean.status, 0, clean.stderr);
  withCopy(PATHS, ({ dir, edit, remove }) => {
    assert.equal(runScript('scripts/check-seo.mjs', [], dir).status, 0);
    edit(PAGE, t => t
      .replace(/<title>[^<]*<\/title>/, `<title>${'x'.repeat(61)}</title>`)
      .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${'y'.repeat(156)}">`)
      .replace(/<link rel="canonical"[^>]*>/, '')
      .replace("manifest-src 'self'; ", '')
      .replace(/<meta property="og:image" content="[^"]*">/, '')
      .replace('<main class="prose" id="main">', '<main class="prose" id="main"><h1>Two</h1><img src="a.png"><a href="nope.html">x</a>'));
    edit('documents/evalsutra/html/01-executive-summary.html', t => t.replace('"@type":"BreadcrumbList"', '"@type":"Other"').replace('"description":"Evidence-first', '"description":"Hidden'));
    edit('documents/evalsutra/html/02-functional-specification.html', t => t.replace('</main>', `${'z'.repeat(310000)}</main>`));
    edit('documents/evalsutra/html/faq-what.html', t => t.replace(/"acceptedAnswer":\{"@type":"Answer","text":"/, '"acceptedAnswer":{"@type":"Answer","text":"Drift '));
    edit('documents/evalsutra/site-root/sitemap.xml', t => t.replace(/ {2}<url><loc>[^<]*03-architecture\.html<\/loc><\/url>\r?\n/, ''));
    edit('docs/seo/keywords.md', t => `${t}\n| quantum bananas | none | README |\n`);
    remove('.github/workflows/pages.yml');
    const bad = runScript('scripts/check-seo.mjs', [], dir);
    assert.equal(bad.status, 1);
    for (const want of [/title over 60/, /description over 155/, /canonical should be/, /h1 count 2/, /image missing alt/, /CSP blocks the web manifest/, /broken internal link nope\.html/, /missing og:image/, /missing BreadcrumbList/, /description is not visible/, /page weight/, /FAQ answer is not visible/, /missing from sitemap\.xml/, /keyword missing from README: quantum bananas/, /missing IndexNow ping/]) {
      assert.match(bad.stderr, want);
    }
  });
  withCopy([], ({ dir }) => assert.equal(runScript('scripts/check-seo.mjs', [], dir).status, 1));
});

test('OSC-79 assembled Pages site serves every sitemap URL and clean URL', () => {
  const site = mkdtempSync(join(tmpdir(), 'es-site-'));
  try {
    cpSync(join(ROOT, 'documents/evalsutra/html'), join(site, 'html'), { recursive: true });
    cpSync(join(ROOT, 'documents/evalsutra/evidence'), join(site, 'evidence'), { recursive: true });
    assert.equal(runScript('scripts/check-seo.mjs', ['--site', site]).status, 1);
    assert.equal(runScript('scripts/pages-root.mjs', [site]).status, 0);
    assert.equal(runScript('scripts/pages-extra.mjs', [site]).status, 0);
    const ok = runScript('scripts/check-seo.mjs', ['--site', site]);
    assert.equal(ok.status, 0, ok.stderr);
    rmSync(join(site, 'compare'), { recursive: true });
    const bad = runScript('scripts/check-seo.mjs', ['--site', site]);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /missing clean URL \/compare\//);
  } finally {
    rmSync(site, { recursive: true, force: true });
  }
});

test('OSC-79 canonical URLs, verification files, share cards and reports', async () => {
  const seo = seoConfig(ROOT);
  assert.equal(canonicalUrl(seo, 'index.html'), seo.site);
  assert.equal(canonicalUrl(seo, '18-compare.html'), `${seo.site}compare/`);
  assert.equal(canonicalUrl(seo, 'evidence/README.html'), `${seo.site}evidence/README.html`);
  assert.equal(cardName('evidence/README.html'), 'evidence-README.png');
  assert.equal(renderSitemap(seo, ['index.html', 'index.html']).match(/<loc>/g).length, 1);
  assert.match(render404(seo), /noindex/);
  assert.deepEqual(verificationFiles({ verification: { google: null, bing: null } }), {});
  const files = verificationFiles({ verification: { google: 'google0123456789abcdef.html', bing: '0123456789ABCDEF' } });
  assert.match(files['google0123456789abcdef.html'], /^google-site-verification: /);
  assert.match(files['BingSiteAuth.xml'], /<user>0123456789ABCDEF<\/user>/);
  assert.throws(() => verificationFiles({ verification: { google: '../x' } }), /bad Google/);
  assert.throws(() => verificationFiles({ verification: { bing: '<x>' } }), /bad Bing/);

  const png = cardPng('Hello');
  assert.equal(cardMatches(png, 'Hello'), true);
  assert.equal(cardMatches(png, 'Other'), false);
  assert.equal(cardMatches(Buffer.alloc(4), 'Hello'), false);
  assert.equal(cardMatches(png.subarray(0, 40), 'Hello'), false);

  const body = indexNowBody(seo, siteFiles(ROOT));
  assert.equal(body.host, 'shahvatsalofficial.github.io');
  assert.ok(body.urlList.includes(seo.site));
  assert.deepEqual(await ping(body, async () => ({ status: 202 })), { ok: true, status: 202 });
  assert.equal((await ping(body, async () => ({ status: 403 }))).ok, false);
  assert.equal((await ping(body, async () => { throw new Error('down'); })).error, 'down');
  assert.equal(runScript('scripts/indexnow.mjs', ['--dry-run']).status, 0);

  assert.match(summarise(null)[0], /NOT_RUN/);
  const lines = summarise({ categories: { seo: { score: 1 }, performance: { score: 0.5 } } });
  assert.match(lines[0], /100 .* ok/);
  assert.match(lines[1], /below target/);
  assert.match(lines[2], /NOT_RUN/);
  assert.equal(runScript('scripts/lighthouse-report.mjs', ['missing.json']).status, 0);

  assert.equal(syncFaqPage('**Q?** old\n**Other** keep', [{ q: 'Q?', a: 'new' }]), '**Q?** new\n**Other** keep');
});
