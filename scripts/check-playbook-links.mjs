#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// C9 revoke URL shape check. Live HTTP is not performed; CI stays offline.
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const book = JSON.parse(readFileSync(join(ROOT, 'rules', 'leak-playbooks.json'), 'utf8'));
const offline = process.argv.includes('--offline');
const errors = [];
for (const row of book.providers) {
  if (!/^https:\/\//.test(row.revoke)) errors.push(`${row.id}: revoke URL must be https`);
  if (!offline) errors.push(`${row.id}: live fetch is disabled; pass --offline`);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`playbook links ok: ${book.providers.length}${offline ? ' (offline shape)' : ''}`);
