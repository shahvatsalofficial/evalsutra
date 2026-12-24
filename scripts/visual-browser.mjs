#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Headless visual contract: 390 and 1440, light and dark, axe, link check, screenshots.
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measure, offlinePageProblems } from './offline-page-contract.mjs';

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

const playwright = await import('playwright').catch(() => null);
if (!playwright) {
  console.error('playwright is required for the headless visual contract');
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
const errors = localLinks();
const server = await startServer();
const { port } = server.address();
const browser = await playwright.chromium.launch({ headless: true });
const axePath = join(ROOT, 'node_modules/axe-core/axe.min.js');
const axeSrc = existsSync(axePath) ? readFileSync(axePath, 'utf8') : null;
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
        const result = await page.evaluate(async () => window.axe.run());
        const bad = (result.violations || []).filter(v => v.impact === 'serious' || v.impact === 'critical');
        if (bad.length) errors.push(`offline page ${theme} ${width}: axe ${bad.map(v => v.id).join(',')}`);
      }
      // Planted bad: the same measurement must notice a hidden diagram and a sideways scroll.
      await page.evaluate(() => { for (const f of document.querySelectorAll('main figure')) f.remove(); const wide = document.createElement('div'); wide.style.width = '4000px'; wide.style.height = '1px'; document.querySelector('main').append(wide); });
      const planted = offlinePageProblems(await page.evaluate(measure));
      if (planted.length < 2) errors.push(`offline page ${theme} ${width}: planted defect not detected`);
      await page.close();
    }
  }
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
