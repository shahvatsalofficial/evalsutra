#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(ROOT, 'data/compare.json'), 'utf8'));
const errors = [];
const now = Date.parse('2026-12-23');
if (!Array.isArray(data.tools) || data.tools.length < 2) errors.push('compare.json needs tools');
for (const t of data.tools) {
  if (!t.id || !t.name || !t.source || !t.date) errors.push(`incomplete tool ${t.id ?? '?'}`);
  const age = (now - Date.parse(t.date)) / 86400000;
  if (!(age >= 0) || age > 120) errors.push(`${t.id}: fact older than 120 days or bad date`);
}
const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
const pages = readFileSync(join(ROOT, 'documents/evalsutra/18-compare.md'), 'utf8');
const built = spawnSync(process.execPath, [join(ROOT, 'scripts/build-compare.mjs'), '--check'], { encoding: 'utf8' });
if (built.status !== 0) errors.push((built.stderr || built.stdout || 'compare build drift').trim());
for (const t of data.tools.filter(x => x.id !== 'evalsutra')) {
  if (!readme.toLowerCase().includes(t.name.toLowerCase().split(' ')[0])) errors.push(`README missing ${t.name}`);
  if (!pages.includes(t.name) && !pages.toLowerCase().includes(t.id)) errors.push(`compare page missing ${t.name}`);
  if (t.betterAt && !pages.includes(t.betterAt) && !pages.includes('Choose them if')) errors.push(`compare page missing rival strength for ${t.name}`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`compare ok: ${data.tools.length} tools`);
