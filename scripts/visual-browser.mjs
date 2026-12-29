#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Headless visual contract: 390 and 1440, light and dark, axe, link check, screenshots.
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measure, offlinePageProblems } from './offline-page-contract.mjs';
import { createRequire } from 'node:module';
import { judgeSecurityPage } from './security-page-judge.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HTML = join(ROOT, 'documents/evalsutra/html');
const OUT = join(ROOT, 'artifacts', 'visual');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.md': 'text/markdown; charset=utf-8' };

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function startServer() {
  const site = join(ROOT, 'documents/evalsutra');
  const server = createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = url === '/' ? '/html/index.html' : url;
    const file = normalize(join(site, rel));
    if (!file.startsWith(site)) {
      res.writeHead(404); res.end('missing'); return;
    }
    let body;
    try { body = readFileSync(file); }
    catch { res.writeHead(404); res.end('missing'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(body);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function localLinks() {
  const errors = [];
  for (const file of walk(HTML).filter(f => f.endsWith('.html'))) {
    const html = readFileSync(file, 'utf8');
    for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const href = m[1];
      if (/^(https?:|mailto:|#|data:)/i.test(href)) continue;
      const target = resolve(dirname(file), href.split('#')[0]);
      if (!existsSync(target)) errors.push(`${file}: missing ${href}`);
    }
  }
  return errors;
}

const tools = createRequire(join(ROOT, '.github/ci-tools/package.json'));
let playwright;
try { playwright = tools('playwright'); }
catch {
  console.error('playwright is required: npm ci --prefix .github/ci-tools --ignore-scripts');
  process.exit(1);
}

async function securityMetrics(page, width) {
  return page.evaluate(viewport => {
    const rows = [...document.querySelectorAll('#main table tbody tr')];
    const name = r => r.cells[0].textContent.trim();
    const shown = el => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
    const edges = [...document.querySelectorAll('#main .tw, #main figure.dia, #main .codewrap, #main h1, #main p')];
    return {
      viewport,
      scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      items: rows.filter(shown).map(name),
      itemsWithoutLink: rows.filter(r => !r.cells[r.cells.length - 1].querySelector('a[href]')).map(name),
      figureVisible: [...document.querySelectorAll('#main figure.dia svg')].some(shown),
      clipped: edges.filter(el => shown(el) && (el.getBoundingClientRect().right > viewport + 1 || el.getBoundingClientRect().left < -1)).map(el => el.className || el.tagName)
    };
  }, width);
}

mkdirSync(OUT, { recursive: true });
const errors = localLinks();
const server = await startServer();
const { port } = server.address();
const browser = await playwright.chromium.launch({ headless: true });
let axeSrc = null;
try { axeSrc = readFileSync(tools.resolve('axe-core/axe.min.js'), 'utf8'); } catch { /* reported below */ }
if (!axeSrc) errors.push('axe-core is required for the accessibility check');

try {
  for (const theme of ['light', 'dark', 'mix']) {
    for (const width of [360, 375, 390, 768, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme === 'dark' ? 'dark' : 'light' });
      await page.addInitScript(t => { try { localStorage.setItem('es-theme', t); } catch { /* blocked */ } }, theme);
      await page.goto(`http://127.0.0.1:${port}/html/index.html`, { waitUntil: 'load' });
      const logoBox = await page.locator('.nav .logo-wrap').boundingBox();
      if (!logoBox || logoBox.width < 90) errors.push(`${theme} ${width}: header logo too small`);
      await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
      const shot = join(OUT, `home-${theme}-${width}.png`);
      await page.screenshot({ path: shot, fullPage: true });
      if (axeSrc) {
        await page.addScriptTag({ content: axeSrc });
        const result = await page.evaluate(async () => window.axe.run());
        const bad = (result.violations || []).filter(v => v.impact === 'serious' || v.impact === 'critical');
        if (bad.length) errors.push(`${theme} ${width}: axe ${bad.map(v => v.id).join(',')}`);
      }
      await page.close();
    }
  }
  for (const theme of ['light', 'dark']) {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
      await page.addInitScript(t => { try { localStorage.setItem('es-theme', t); } catch { /* blocked */ } }, theme);
      await page.goto(`http://127.0.0.1:${port}/html/22-offline-install.html`, { waitUntil: 'load' });
      await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
      errors.push(...offlinePageProblems(await page.evaluate(measure)).map(p => `offline page ${theme} ${width}: ${p}`));
      await page.screenshot({ path: join(OUT, `offline-${theme}-${width}.png`), fullPage: true });
      if (axeSrc) {
        await page.addScriptTag({ content: axeSrc });
        const offlineAxe = await page.evaluate(async () => window.axe.run());
        const offlineBad = (offlineAxe.violations || []).filter(v => v.impact === 'serious' || v.impact === 'critical');
        if (offlineBad.length) errors.push(`offline page ${theme} ${width}: axe ${offlineBad.map(v => v.id).join(',')}`);
      }
      // Planted bad: the same measurement must notice a hidden diagram and a sideways scroll.
      await page.evaluate(() => { for (const f of document.querySelectorAll('main figure')) f.remove(); const wide = document.createElement('div'); wide.style.width = '4000px'; wide.style.height = '1px'; document.querySelector('main').append(wide); });
      const plantedOffline = offlinePageProblems(await page.evaluate(measure));
      if (plantedOffline.length < 2) errors.push(`offline page ${theme} ${width}: planted defect not detected`);
      await page.close();
    }
  }
  for (const theme of ['light', 'dark']) {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
      await page.addInitScript(t => { try { localStorage.setItem('es-theme', t); } catch { /* blocked */ } }, theme);
      await page.goto(`http://127.0.0.1:${port}/html/19-security-glance.html`, { waitUntil: 'load' });
      await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
      errors.push(...judgeSecurityPage(await securityMetrics(page, width)).map(e => `security page ${theme} ${width}: ${e}`));
      await page.screenshot({ path: join(OUT, `security-${theme}-${width}.png`), fullPage: true });
      if (axeSrc) {
        await page.addScriptTag({ content: axeSrc });
        const result = await page.evaluate(async () => window.axe.run());
        const bad = (result.violations || []).filter(v => v.impact === 'serious' || v.impact === 'critical');
        if (bad.length) errors.push(`security page ${theme} ${width}: axe ${bad.map(v => v.id).join(',')}`);
      }
      await page.close();
    }
  }
  for (const theme of ['light', 'dark']) {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
      await page.addInitScript(t => { try { localStorage.setItem('es-theme', t); } catch { /* blocked */ } }, theme);
      await page.goto(`http://127.0.0.1:${port}/html/23-architecture.html`, { waitUntil: 'load' });
      await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
      const figs = page.locator('figure.flow');
      if (await figs.count() !== 4) errors.push(`architecture page ${theme} ${width}: expected 4 diagrams`);
      const fig = figs.first();
      const svg = fig.locator('svg.flow-svg:visible');
      const before = (await svg.boundingBox())?.width || 0;
      await fig.locator('[data-zoom="1"]').click();
      const after = (await svg.boundingBox())?.width || 0;
      if (!before || after <= before) errors.push(`architecture page ${theme} ${width}: zoom did not enlarge the diagram`);
      await fig.locator('[data-zoom="0"]').click();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (overflow) errors.push(`architecture page ${theme} ${width}: sideways overflow`);
      await page.screenshot({ path: join(OUT, `architecture-${theme}-${width}.png`), fullPage: true });
      if (axeSrc) {
        await page.addScriptTag({ content: axeSrc });
        const result = await page.evaluate(async () => window.axe.run());
        const bad = (result.violations || []).filter(v => v.impact === 'serious' || v.impact === 'critical');
        if (bad.length) errors.push(`architecture page ${theme} ${width}: axe ${bad.map(v => v.id).join(',')}`);
      }
      await page.close();
    }
  }
  for (const theme of ['light', 'dark']) {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
      await page.addInitScript(t => { try { localStorage.setItem('es-theme', t); } catch { /* blocked */ } }, theme);
      await page.goto(`http://127.0.0.1:${port}/html/27-flows-and-gaps.html`, { waitUntil: 'load' });
      await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
      const measureFlows = () => ({
        figures: [...document.querySelectorAll('figure.flow svg.flow-svg')].filter(s => s.getBoundingClientRect().width > 0).length,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        gaps: document.querySelectorAll('main a[href*="/evalsutra/issues/"]').length
      });
      const judgeFlows = m => [m.figures !== 5 && 'expected 5 flows', m.overflow && 'sideways overflow', m.gaps < 1 && 'no gap issues'].filter(Boolean);
      errors.push(...judgeFlows(await page.evaluate(measureFlows)).map(e => `flows page ${theme} ${width}: ${e}`));
      await page.screenshot({ path: join(OUT, `flows-${theme}-${width}.png`), fullPage: true });
      if (axeSrc) {
        await page.addScriptTag({ content: axeSrc });
        const result = await page.evaluate(async () => window.axe.run());
        const bad = (result.violations || []).filter(v => v.impact === 'serious' || v.impact === 'critical');
        if (bad.length) errors.push(`flows page ${theme} ${width}: axe ${bad.map(v => v.id).join(',')}`);
      }
      await page.evaluate(() => { for (const f of document.querySelectorAll('figure.flow')) f.remove(); });
      if (!judgeFlows(await page.evaluate(measureFlows)).length) errors.push(`flows page ${theme} ${width}: planted defect not detected`);
      await page.close();
    }
  }
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    await page.goto(`http://127.0.0.1:${port}/html/18-compare.html`, { waitUntil: 'load' });
    const summary = page.locator('.cmp-phone');
    const full = page.locator('details.cmp-full').first();
    const open = await full.evaluate(d => d.open);
    if (width === 390) {
      const box = await summary.boundingBox();
      if (!box || box.height > 844) errors.push('compare page 390: phone summary missing or taller than one screen');
      if (open) errors.push('compare page 390: full table should start folded');
    } else if (await summary.isVisible() || !open) errors.push('compare page 1440: full table should be shown');
    if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) errors.push(`compare page ${width}: sideways overflow`);
    await page.screenshot({ path: join(OUT, `compare-${width}.png`), fullPage: true });
    await page.close();
  }
  // Self-test: a planted bad page (overflow, one row, no link, no picture) must be rejected.
  const planted = await browser.newPage({ viewport: { width: 390, height: 900 } });
  await planted.setContent('<main id="main"><h1 style="width:900px">x</h1><table><tbody><tr><td>CodeQL</td><td>none</td></tr></tbody></table></main>');
  const caught = judgeSecurityPage(await securityMetrics(planted, 390)).join('\n');
  for (const want of ['overflow', 'missing item', 'no proof link', 'picture', 'outside the viewport']) {
    if (!caught.includes(want)) errors.push(`security page self-test did not detect: ${want}`);
  }
  await planted.close();
  const brand = await browser.newPage({ viewport: { width: 390, height: 900 }, javaScriptEnabled: false });
  await brand.goto(`http://127.0.0.1:${port}/html/17-brand.html`, { waitUntil: 'load' });
  const brandLogo = await brand.locator('.nav .logo-wrap svg').count();
  if (brandLogo < 1) errors.push('brand page logo missing with JavaScript off');
  await brand.screenshot({ path: join(OUT, 'brand-noscript-390.png'), fullPage: true });
  await brand.close();
} finally {
  await browser.close();
  server.close();
}

writeFileSync(join(OUT, 'visual-browser.json'), JSON.stringify({ viewports: [360, 375, 390, 768, 1440], themes: ['light', 'dark', 'mix'], errors, ok: errors.length === 0 }, null, 2) + '\n');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('visual browser ok: 390/1440 light/dark/mix screenshots, axe, link check');
