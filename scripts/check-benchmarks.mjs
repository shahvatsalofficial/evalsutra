#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(process.env.EVALSUTRA_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'));
const errors = [];
const jsonPath = join(ROOT, 'benchmarks/results.json');
const mdPath = join(ROOT, 'documents/evalsutra/25-benchmarks.md');
if (!existsSync(jsonPath)) errors.push('missing benchmarks/results.json');
if (!existsSync(mdPath)) errors.push('missing documents/evalsutra/25-benchmarks.md');
if (!errors.length) {
  const data = JSON.parse(readFileSync(jsonPath, 'utf8'));
  const md = readFileSync(mdPath, 'utf8');
  const rows = {
    Version: data.version,
    Cases: data.cases,
    Correct: data.correct,
    'False pass': data.falsePass,
    'False fail': data.falseFail,
    'Review rate': data.reviewRate
  };
  for (const [label, value] of Object.entries(rows)) {
    if (value === undefined) errors.push(`results.json missing ${label}`);
    else if (!md.includes(`| ${label} | ${value} |`)) errors.push(`benchmarks page missing ${label}=${value}`);
  }
  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
  if (!readme.includes('25-benchmarks')) errors.push('README missing benchmarks page link');
  const compare = readFileSync(join(ROOT, 'documents/evalsutra/18-compare.md'), 'utf8');
  if (!compare.includes('25-benchmarks')) errors.push('compare page missing benchmarks link');
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('benchmarks page matches results.json');
