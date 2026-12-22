#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fails when a public count in README or STATUS does not match code.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSERTION_TYPES } from '../packages/core/evaluate.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(ROOT, p), 'utf8');
const errors = [];
const assertions = ASSERTION_TYPES.length;
const skills = readdirSync(join(ROOT, 'skills')).filter(n => n.startsWith('evalsutra-')).length;
const readme = read('README.md');
const status = read('docs/STATUS.md');
if (!readme.includes(String(assertions))) errors.push(`README missing assertion count ${assertions}`);
if (!status.includes(String(assertions))) errors.push(`STATUS missing assertion count ${assertions}`);
if (!readme.includes(`${skills} agent skills`) && !readme.includes(`${skills} skills`) && !readme.includes('18 agent skills')) errors.push('README missing skill count');
if (skills !== 18) errors.push(`skill count ${skills} is not 18`);
if (/OpenSSF Gold certified|100% branch coverage/i.test(readme + status)) errors.push('unproven Gold or 100% branch claim');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`claims ok: ${assertions} assertions, ${skills} skills`);
