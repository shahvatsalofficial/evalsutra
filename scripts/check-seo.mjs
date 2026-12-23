#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HTML = join(ROOT, 'documents/evalsutra/html');
const errors = [];
const titles = new Map();
const keys = readFileSync(join(ROOT, 'docs/seo/keywords.md'), 'utf8');
const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
for (const line of keys.split('\n')) {
  const m = /^- (.+)$/.exec(line.trim());
  if (!m) continue;
  if (!readme.toLowerCase().includes(m[1].toLowerCase()) && !readFileSync(join(HTML, 'index.html'), 'utf8').toLowerCase().includes(m[1].toLowerCase())) {
    errors.push(`keyword missing from README or home title: ${m[1]}`);
  }
}
for (const name of readdirSync(HTML).filter(n => n.endsWith('.html'))) {
  const html = readFileSync(join(HTML, name), 'utf8');
  const decode = s => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&#39;/g, "'");
  const title = decode(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '');
  const desc = decode(/<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '');
  const h1 = [...html.matchAll(/<h1[\s>]/g)].length;
  if (!title) errors.push(`${name}: missing title`);
  if (title.length > 60) errors.push(`${name}: title over 60`);
  if (!desc) errors.push(`${name}: missing description`);
  if (desc.length > 155) errors.push(`${name}: description over 155`);
  if (!html.includes('rel="canonical"')) errors.push(`${name}: missing canonical`);
  if (h1 !== 1) errors.push(`${name}: h1 count ${h1}`);
  if (titles.has(title)) errors.push(`${name}: duplicate title ${title}`);
  titles.set(title, name);
  if (/<img\b(?![^>]*\balt=)/i.test(html)) errors.push(`${name}: image missing alt`);
  if (/noindex/i.test(html)) errors.push(`${name}: noindex on a real page`);
  if (name === '11-faq-and-glossary.html' || name.startsWith('faq-')) {
    if (!html.includes('"@type":"FAQPage"')) errors.push(`${name}: missing FAQPage JSON-LD`);
  }
}
if (!existsSync(join(ROOT, 'documents/evalsutra/html/assets/site.webmanifest'))) errors.push('missing site.webmanifest');
const htmlNames = readdirSync(HTML).filter(n => n.endsWith('.html'));
if (htmlNames.length < 20) errors.push('too few HTML pages for sitemap coverage');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`seo ok: ${titles.size} pages`);
