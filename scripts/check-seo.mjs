#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-79: SEO checks over the built Pages site.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { rootFromEnv, readText, readJsonFile, finishCheck, isMain } from './gen-lib.mjs';
import { canonicalUrl, cardName, renderSitemap, verificationFiles } from './seo-lib.mjs';

const decode = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&middot;/g, '·').replace(/&amp;/g, '&');
const meta = (html, attr, name) => decode(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`).exec(html)?.[1] ?? '');
const visible = html => decode(html.replace(/<head>[\s\S]*?<\/head>/, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<\/?(a|code|strong|em|b|i|span)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const squash = s => s.replace(/\s+/g, ' ').trim();

export function checkKeywords(root, home) {
  const errors = [];
  const keys = readText(root, 'docs/seo/keywords.md');
  const readme = readText(root, 'README.md').toLowerCase();
  const about = readJsonFile(root, '.github/repo-metadata.json').description.toLowerCase();
  const title = decode(/<title>([^<]*)<\/title>/.exec(home)?.[1] ?? '').toLowerCase();
  const where = { About: about, README: readme, 'Pages title': title };
  if (!keys.includes('## Rival names')) errors.push('keywords.md missing rival names');
  const rows = keys.split('\n').filter(l => /^\| /.test(l) && !/^\| Phrase/.test(l));
  if (!rows.length) errors.push('keywords.md has no phrase table');
  for (const row of rows) {
    const [phrase, intent, place] = row.split('|').slice(1, -1).map(c => c.trim());
    if (!intent) errors.push(`keyword ${phrase}: missing search intent`);
    for (const p of (place || '').split(',').map(s => s.trim())) {
      if (!(p in where)) errors.push(`keyword ${phrase}: unknown place ${p}`);
      else if (!where[p].includes(phrase.toLowerCase())) errors.push(`keyword missing from ${p}: ${phrase}`);
    }
  }
  return errors;
}

export function checkSeo(root) {
  const errors = [];
  const htmlDir = join(root, 'documents/evalsutra/html');
  for (const f of ['data/seo.json', 'docs/seo/keywords.md', 'README.md', '.github/repo-metadata.json', 'documents/evalsutra/html/index.html', 'documents/evalsutra/site-root/sitemap.xml', 'documents/evalsutra/site-root/robots.txt', 'documents/evalsutra/site-root/404.html']) {
    if (!existsSync(join(root, f))) errors.push(`missing ${f}`);
  }
  if (errors.length) return errors;
  const seo = readJsonFile(root, 'data/seo.json');
  const home = readText(root, 'documents/evalsutra/html/index.html');
  errors.push(...checkKeywords(root, home));
  const sitemap = readText(root, 'documents/evalsutra/site-root/sitemap.xml');
  const robots = readText(root, 'documents/evalsutra/site-root/robots.txt');
  if (!robots.includes(`Sitemap: ${seo.site}sitemap.xml`)) errors.push('robots.txt missing sitemap');
  if (!readText(root, 'documents/evalsutra/site-root/404.html').includes('<h1>')) errors.push('404 page missing h1');
  const keyFile = `documents/evalsutra/site-root/${seo.indexNowId}.txt`;
  if (!/^[a-zA-Z0-9-]{8,128}$/.test(seo.indexNowId || '') || !existsSync(join(root, keyFile)) || readText(root, keyFile).trim() !== seo.indexNowId) errors.push('IndexNow key file missing or wrong');
  try {
    for (const [name, body] of Object.entries(verificationFiles(seo))) {
      const p = `documents/evalsutra/site-root/${name}`;
      if (!existsSync(join(root, p)) || readText(root, p) !== body) errors.push(`verification file ${name} missing or wrong`);
    }
  } catch (e) { errors.push(e.message); }
  const pagesYml = existsSync(join(root, '.github/workflows/pages.yml')) ? readText(root, '.github/workflows/pages.yml') : '';
  if (!pagesYml.includes('scripts/indexnow.mjs')) errors.push('pages.yml missing IndexNow ping');
  const reportYml = existsSync(join(root, '.github/workflows/report-only.yml')) ? readText(root, '.github/workflows/report-only.yml') : '';
  if (!reportYml.includes('scripts/lighthouse-report.mjs')) errors.push('report-only.yml missing Lighthouse report');
  const manual = existsSync(join(root, 'docs/seo/manual-settings.md')) ? readText(root, 'docs/seo/manual-settings.md') : '';
  if (!manual.includes('verification.google') || !manual.includes('verification.bing')) errors.push('manual-settings.md missing verification steps');
  if (readJsonFile(root, '.github/repo-metadata.json').homepage !== seo.site) errors.push('homepage is not the canonical host');
  for (const [, loc] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) if (!loc.startsWith(seo.site)) errors.push(`sitemap URL off the canonical host: ${loc}`);

  const shared = ['site.css', 'site.js'].reduce((n, f) => n + (existsSync(join(htmlDir, 'assets', f)) ? statSync(join(htmlDir, 'assets', f)).size : 0), 0);
  const titles = new Map(), descs = new Map();
  const names = readdirSync(htmlDir).filter(n => n.endsWith('.html')).sort();
  const all = [...names, 'evidence/README.html'];
  if (sitemap !== renderSitemap(seo, all)) errors.push('sitemap.xml drifted from the built pages');
  for (const name of all) {
    const rel = name.startsWith('evidence/') ? `documents/evalsutra/${name}` : `documents/evalsutra/html/${name}`;
    if (!existsSync(join(root, rel))) { errors.push(`missing ${rel}`); continue; }
    const html = readText(root, rel);
    const title = decode(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '');
    const desc = meta(html, 'name', 'description');
    if (!title) errors.push(`${name}: missing title`);
    if (title.length > 60) errors.push(`${name}: title over 60`);
    if (!desc) errors.push(`${name}: missing description`);
    if (desc.length > 155) errors.push(`${name}: description over 155`);
    if (titles.has(title)) errors.push(`${name}: duplicate title ${title}`);
    if (descs.has(desc)) errors.push(`${name}: duplicate description`);
    titles.set(title, name); descs.set(desc, name);
    const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
    if (canonical !== canonicalUrl(seo, name)) errors.push(`${name}: canonical should be ${canonicalUrl(seo, name)}`);
    if (!sitemap.includes(`<loc>${canonicalUrl(seo, name)}</loc>`)) errors.push(`${name}: missing from sitemap.xml`);
    const h1 = [...html.matchAll(/<h1[\s>]/g)].length;
    if (h1 !== 1) errors.push(`${name}: h1 count ${h1}`);
    if (/<img\b(?![^>]*\balt=)/i.test(html)) errors.push(`${name}: image missing alt`);
    if (/noindex/i.test(html)) errors.push(`${name}: noindex on a real page`);
    const csp = meta(html, 'http-equiv', 'Content-Security-Policy');
    if (csp && html.includes('rel="manifest"') && !csp.includes("manifest-src 'self'")) errors.push(`${name}: CSP blocks the web manifest`);

    const card = `${seo.site}html/assets/cards/${cardName(name)}`;
    for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) if (!meta(html, 'property', p)) errors.push(`${name}: missing ${p}`);
    for (const p of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) if (!meta(html, 'name', p)) errors.push(`${name}: missing ${p}`);
    if (meta(html, 'property', 'og:image') !== card || meta(html, 'name', 'twitter:image') !== card) errors.push(`${name}: share image is not the per-page card`);
    if (!existsSync(join(htmlDir, 'assets/cards', cardName(name)))) errors.push(`${name}: missing share card`);

    const lds = [];
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try { lds.push(JSON.parse(m[1])); } catch { errors.push(`${name}: invalid JSON-LD`); }
    }
    const text = visible(html);
    const app = lds.find(l => l['@type'] === 'SoftwareApplication');
    if (!app) errors.push(`${name}: missing SoftwareApplication JSON-LD`);
    else {
      for (const k of ['name', 'applicationCategory', 'operatingSystem', 'license', 'codeRepository']) if (!app[k]) errors.push(`${name}: SoftwareApplication missing ${k}`);
      if (app.offers?.price !== '0') errors.push(`${name}: SoftwareApplication offer is not free`);
      if (!text.includes(squash(app.description || '\u0000'))) errors.push(`${name}: SoftwareApplication description is not visible`);
    }
    const crumbs = lds.find(l => l['@type'] === 'BreadcrumbList');
    if (!crumbs) errors.push(`${name}: missing BreadcrumbList JSON-LD`);
    else for (const c of crumbs.itemListElement) if (!text.includes(squash(c.name))) errors.push(`${name}: breadcrumb "${c.name}" is not visible`);
    const faq = lds.find(l => l['@type'] === 'FAQPage');
    if ((name === '11-faq-and-glossary.html' || name.startsWith('faq-')) && !faq) errors.push(`${name}: missing FAQPage JSON-LD`);
    for (const q of faq?.mainEntity || []) {
      if (!text.includes(squash(q.name))) errors.push(`${name}: FAQ question is not visible: ${q.name}`);
      if (!text.includes(squash(q.acceptedAnswer.text))) errors.push(`${name}: FAQ answer is not visible: ${q.name}`);
    }

    const extra = html.includes('assets/playground.mjs') && existsSync(join(htmlDir, 'assets/playground.mjs')) ? statSync(join(htmlDir, 'assets/playground.mjs')).size : 0;
    const weight = Buffer.byteLength(html) + (html.includes('assets/site.css') ? shared : 0) + extra;
    if (weight >= seo.maxPageBytes) errors.push(`${name}: page weight ${weight} bytes`);

    const dir = name.startsWith('evidence/') ? join(root, 'documents/evalsutra/evidence') : htmlDir;
    for (const [, href] of html.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
      if (/^(https?:|mailto:|#)/.test(href)) continue;
      const file = posix.normalize(href.split('#')[0].split('?')[0]);
      if (!existsSync(join(dir, file))) errors.push(`${name}: broken internal link ${href}`);
    }
    for (const f of seo.family) if (!html.includes(`href="${f.url}"`)) errors.push(`${name}: missing Sutra family link ${f.name}`);
  }
  for (const hub of seo.hub) {
    if (!home.includes(`href="${hub}"`)) errors.push(`home does not link ${hub}`);
    const p = join(htmlDir, hub);
    if (!existsSync(p) || !readFileSync(p, 'utf8').includes('href="index.html"')) errors.push(`${hub} does not link home`);
  }
  if (!existsSync(join(htmlDir, 'assets/site.webmanifest'))) errors.push('missing site.webmanifest');
  if (names.length < 20) errors.push('too few HTML pages for sitemap coverage');
  return errors;
}

// Check an assembled Pages folder: every sitemap URL and every relative link in the clean-URL copies resolves.
export function checkSite(root, site) {
  const errors = [];
  const seo = readJsonFile(root, 'data/seo.json');
  const rootDir = join(root, 'documents/evalsutra/site-root');
  for (const f of readdirSync(rootDir)) {
    if (!existsSync(join(site, f))) errors.push(`site missing ${f}`);
    else if (readFileSync(join(site, f), 'utf8') !== readFileSync(join(rootDir, f), 'utf8')) errors.push(`site ${f} drifted`);
  }
  if (errors.length) return errors;
  const sitemap = readFileSync(join(site, 'sitemap.xml'), 'utf8');
  for (const [, loc] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const rel = loc.slice(seo.site.length);
    const file = rel === '' || rel.endsWith('/') ? `${rel}index.html` : rel;
    if (!existsSync(join(site, file))) errors.push(`sitemap URL not served: ${loc}`);
  }
  for (const [page, clean] of Object.entries(seo.cleanUrls)) {
    const dir = join(site, clean);
    const p = join(dir, 'index.html');
    if (!existsSync(p)) { errors.push(`missing clean URL /${clean}`); continue; }
    const html = readFileSync(p, 'utf8');
    if (!html.includes(`<link rel="canonical" href="${canonicalUrl(seo, page)}">`)) errors.push(`/${clean}: wrong canonical`);
    for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto:|#|data:)/.test(href)) continue;
      if (!existsSync(join(dir, href.split('#')[0].split('?')[0]))) errors.push(`/${clean}: broken link ${href}`);
    }
  }
  return errors;
}

if (isMain(import.meta.url)) {
  const at = process.argv.indexOf('--site');
  const root = rootFromEnv();
  finishCheck('seo', at > 0 ? checkSite(root, process.argv[at + 1] || '') : checkSeo(root));
}
