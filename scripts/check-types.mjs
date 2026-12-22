#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Confirms the public API and TypeScript declaration list the same names.
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dts = readFileSync(join(ROOT, 'packages/index.d.ts'), 'utf8');
const api = await import('../packages/index.mjs');
const names = [...dts.matchAll(/export (?:function|const) ([A-Za-z0-9_]+)/g)].map(m => m[1]);
const missing = names.filter(n => api[n] === undefined);
if (missing.length) {
  console.error(`types missing runtime exports: ${missing.join(', ')}`);
  process.exit(1);
}
console.log(`types ok: ${names.length} exports`);
