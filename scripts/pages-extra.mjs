#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { readdirSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seoConfig } from './seo-lib.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = resolve(process.argv[2] ?? join(ROOT, '_site'));
const htmlDir = join(site, 'html');
const seo = seoConfig(ROOT);
mkdirSync(join(site, '.well-known'), { recursive: true });
const pages = existsSync(htmlDir) ? readdirSync(htmlDir).filter(n => n.endsWith('.html')).sort() : [];
for (const [file, clean] of Object.entries(seo.cleanUrls)) {
  if (!clean) continue;
  const src = join(htmlDir, file);
  if (!existsSync(src)) continue;
  const dir = join(site, clean.replace(/\/$/, ''));
  mkdirSync(dir, { recursive: true });
  const html = readFileSync(src, 'utf8')
    .replace(/(href|src)="(?!https?:|mailto:|#|data:)([^"]+)"/g, (_, attr, href) => {
      if (href.startsWith('../')) return `${attr}="${href}"`;
      return `${attr}="../html/${href}"`;
    });
  writeFileSync(join(dir, 'index.html'), html);
}
const rootFiles = join(ROOT, 'documents/evalsutra/site-root');
for (const name of readdirSync(rootFiles)) copyFileSync(join(rootFiles, name), join(site, name));
const sec = join(ROOT, 'documents/evalsutra/security.txt');
if (existsSync(sec)) copyFileSync(sec, join(site, '.well-known/security.txt'));
console.log(`pages extra: ${pages.length} html urls`);
