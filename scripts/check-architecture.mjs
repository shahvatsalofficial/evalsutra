#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
if (!existsSync(join(ROOT, 'ARCHITECTURE.md'))) errors.push('missing ARCHITECTURE.md');
const dir = join(ROOT, 'docs/architecture');
if (!existsSync(dir)) errors.push('missing docs/architecture');
else {
  for (const name of ['context.mmd', 'parts.mmd', 'data-flow.mmd', 'trust.mmd']) {
    if (!existsSync(join(dir, name))) errors.push(`missing docs/architecture/${name}`);
  }
  const parts = existsSync(join(dir, 'parts.mmd')) ? readFileSync(join(dir, 'parts.mmd'), 'utf8') : '';
  for (const mod of ['packages/cli/evalsutra.mjs', 'packages/core/evaluate.mjs', 'packages/reporters/index.mjs', 'packages/core/offline.mjs']) {
    if (!existsSync(join(ROOT, mod))) errors.push(`missing module ${mod}`);
    if (parts && !parts.includes(mod.split('/').pop().replace('.mjs', ''))) errors.push(`parts.mmd missing ${mod}`);
  }
}
const adr = join(ROOT, 'docs/adr');
if (!existsSync(adr) || readdirSync(adr).filter(n => n.endsWith('.md')).length < 6) errors.push('docs/adr needs template plus 5 records');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('architecture ok');
