#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const path = join(ROOT, '.github/rulesets/main.json');
const errors = [];
if (!existsSync(path)) errors.push('missing .github/rulesets/main.json');
else {
  const rules = JSON.parse(readFileSync(path, 'utf8'));
  const types = (rules.rules ?? []).map(r => r.type);
  for (const t of ['deletion', 'non_fast_forward', 'required_linear_history', 'pull_request', 'required_status_checks']) {
    if (!types.includes(t)) errors.push(`ruleset missing ${t}`);
  }
}
const tags = join(ROOT, '.github/rulesets/tags.json');
if (!existsSync(tags)) errors.push('missing .github/rulesets/tags.json');
else {
  const rules = JSON.parse(readFileSync(tags, 'utf8'));
  const types = (rules.rules ?? []).map(r => r.type);
  for (const t of ['deletion', 'non_fast_forward']) {
    if (!types.includes(t)) errors.push(`tag ruleset missing ${t}`);
  }
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('ruleset file ok');
