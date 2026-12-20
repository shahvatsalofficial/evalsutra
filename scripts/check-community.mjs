#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const need = [
  'CONTRIBUTING.md',
  'GOVERNANCE.md',
  '.github/CODEOWNERS',
  '.github/PULL_REQUEST_TEMPLATE.md',
  '.github/ISSUE_TEMPLATE/bug.yml',
  '.github/ISSUE_TEMPLATE/false-positive.yml',
  '.github/ISSUE_TEMPLATE/new-assertion.yml',
  '.github/ISSUE_TEMPLATE/docs.yml',
  '.github/ISSUE_TEMPLATE/config.yml',
  '.github/labels.yml',
  '.github/good-first-issues.md'
];
for (const p of need) if (!existsSync(join(ROOT, p))) errors.push(`missing ${p}`);

const contrib = existsSync(join(ROOT, 'CONTRIBUTING.md')) ? readFileSync(join(ROOT, 'CONTRIBUTING.md'), 'utf8') : '';
for (const needle of ['git clone', 'npm test', 'Signed-off-by', 'add an assertion', 'add a skill', 'evalsutra audit']) {
  if (!contrib.toLowerCase().includes(needle.toLowerCase()) && !contrib.includes(needle)) errors.push(`CONTRIBUTING.md missing ${needle}`);
}
const owners = existsSync(join(ROOT, '.github/CODEOWNERS')) ? readFileSync(join(ROOT, '.github/CODEOWNERS'), 'utf8') : '';
if (!owners.includes('@vatsalshah-ai') || !owners.includes('@shahvatsalofficial')) errors.push('CODEOWNERS missing both owners');
const gov = existsSync(join(ROOT, 'GOVERNANCE.md')) ? readFileSync(join(ROOT, 'GOVERNANCE.md'), 'utf8') : '';
if (!gov.includes('DCO') || gov.length < 400) errors.push('GOVERNANCE.md is still a starter');
const issues = existsSync(join(ROOT, '.github/good-first-issues.md')) ? readFileSync(join(ROOT, '.github/good-first-issues.md'), 'utf8') : '';
const seeds = [...issues.matchAll(/^\d+\./gm)];
if (seeds.length < 10) errors.push(`good-first-issues.md has ${seeds.length} items, need 10`);
const forms = existsSync(join(ROOT, '.github/ISSUE_TEMPLATE')) ? readdirSync(join(ROOT, '.github/ISSUE_TEMPLATE')).filter(f => f.endsWith('.yml')) : [];
if (forms.length < 5) errors.push('need bug, false-positive, new-assertion, docs forms plus config.yml');

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('community files ok');
