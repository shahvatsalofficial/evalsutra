#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Writes a real Pages root home from the built landing page. Not a stub redirect.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = resolve(process.argv[2] ?? join(ROOT, '_site'));
mkdirSync(site, { recursive: true });
const html = readFileSync(join(ROOT, 'documents/evalsutra/html/index.html'), 'utf8')
  .replace(/(href|src)="(?!https?:|mailto:|#|data:)([^"]+)"/g, (_, attr, href) => {
    if (href.startsWith('../')) return `${attr}="${href.slice(3)}"`;
    return `${attr}="html/${href}"`;
  })
  .replace('href="https://shahvatsalofficial.github.io/evalsutra/html/index.html"', 'href="https://shahvatsalofficial.github.io/evalsutra/"');
writeFileSync(join(site, 'index.html'), html);
console.log('pages root: wrote real home from html/index.html');
