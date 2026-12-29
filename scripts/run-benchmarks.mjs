#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Writes benchmarks/results.json from the known-answer audit table. Counts only; timing is omitted.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAudit } from '../packages/audit/audit.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '2026-12-29';
const SEED = 1;

export function benchmarkResult() {
  const audit = runAudit();
  const g1 = audit.checks.find(c => c.id === 'G1');
  const g2 = audit.checks.find(c => c.id === 'G2');
  const g3 = audit.checks.find(c => c.id === 'G3');
  const cases = audit.knownAnswerCases;
  const wrong = Number(String(g1?.observed ?? '0').replace(/[^\d]/g, '')) || 0;
  const falsePass = Number(g2?.observed ?? 0);
  const falseFail = Number(g3?.observed ?? 0);
  const correct = cases - wrong;
  const reviewRate = 0;
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  return {
    schemaVersion: 1,
    version: pkg.version,
    date: DATE,
    seed: SEED,
    cases,
    correct,
    falsePass,
    falseFail,
    reviewRate,
    environment: { node: 'recorded-at-check', platform: 'windows-and-linux-ci' }
  };
}

export function countsOf(result) {
  return {
    cases: result.cases,
    correct: result.correct,
    falsePass: result.falsePass,
    falseFail: result.falseFail,
    reviewRate: result.reviewRate,
    version: result.version
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const first = benchmarkResult();
  const second = benchmarkResult();
  if (JSON.stringify(countsOf(first)) !== JSON.stringify(countsOf(second))) {
    console.error('benchmark counts changed between two runs');
    process.exit(1);
  }
  if (process.argv.includes('--check')) {
    const committed = JSON.parse(readFileSync(join(ROOT, 'benchmarks/results.json'), 'utf8'));
    if (JSON.stringify(countsOf(committed)) !== JSON.stringify(countsOf(first))) {
      console.error('benchmarks/results.json counts drifted');
      process.exit(1);
    }
    console.log(`benchmarks ok: ${first.cases} cases, ${first.correct} correct`);
  } else {
    mkdirSync(join(ROOT, 'benchmarks'), { recursive: true });
    writeFileSync(join(ROOT, 'benchmarks/results.json'), `${JSON.stringify(first, null, 2)}\n`);
    console.log(`wrote benchmarks/results.json: ${first.cases} cases`);
  }
}
