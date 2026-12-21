#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Optional network check for C9 revoke URLs. Offline tests only check https shape.
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const book = JSON.parse(readFileSync(join(ROOT, 'rules', 'leak-playbooks.json'), 'utf8'));
const offline = process.argv.includes('--offline');
const errors = [];
for (const row of book.providers) {
  if (!/^https:\/\//.test(row.revoke)) errors.push(`${row.id}: revoke URL must be https`);
  if (offline) continue;
  try {
    const res = await fetch(row.revoke, { method: 'HEAD', redirect: 'follow' });
    if (res.status >= 400) errors.push(`${row.id}: HTTP ${res.status}`);
  } catch (e) {
    errors.push(`${row.id}: ${e.message}`);
  }
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`playbook links ok: ${book.providers.length}${offline ? ' (offline shape)' : ''}`);
