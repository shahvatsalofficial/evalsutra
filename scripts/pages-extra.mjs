#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { readdirSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = resolve(process.argv[2] ?? join(ROOT, '_site'));
const htmlDir = join(site, 'html');
const origin = 'https://shahvatsalofficial.github.io/evalsutra';
mkdirSync(join(site, '.well-known'), { recursive: true });
const pages = existsSync(htmlDir) ? readdirSync(htmlDir).filter(n => n.endsWith('.html')).sort() : [];
const urls = [`${origin}/`, ...pages.map(n => `${origin}/html/${n}`)];
writeFileSync(join(site, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(site, 'robots.txt'), [
  'User-agent: *',
  'Allow: /',
  'User-agent: GPTBot',
  'Allow: /',
  'User-agent: OAI-SearchBot',
  'Allow: /',
  'User-agent: ClaudeBot',
  'Allow: /',
  'User-agent: Claude-SearchBot',
  'Allow: /',
  'User-agent: PerplexityBot',
  'Allow: /',
  'User-agent: Google-Extended',
  'Disallow: /',
  `Sitemap: ${origin}/sitemap.xml`,
  ''
].join('\n'));
const sec = join(ROOT, 'documents/evalsutra/security.txt');
if (existsSync(sec)) copyFileSync(sec, join(site, '.well-known/security.txt'));
console.log(`pages extra: ${pages.length} html urls`);
