#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fails when built HTML or reports load a remote script, stylesheet, font, or image.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

const remoteLoad = /<(?:script|img|iframe|source)\b[^>]*(?:src|srcset)="https?:\/\/[^"]+"/i;
const remoteCss = /<link\b[^>]*rel="stylesheet"[^>]*href="https?:\/\/[^"]+"/i;
for (const file of walk(join(ROOT, 'documents/evalsutra/html'))) {
  const html = readFileSync(file, 'utf8');
  if (remoteLoad.test(html) || remoteCss.test(html)) errors.push(`${file}: remote asset load`);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('no-external ok: built HTML loads no remote script, style, font, or image');
