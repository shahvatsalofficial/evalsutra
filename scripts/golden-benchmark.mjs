#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAudit } from '../packages/audit/audit.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const write = process.argv.includes('--write');
const audit = runAudit();
const g1 = audit.checks.find(c => c.id === 'G1');
const g2 = audit.checks.find(c => c.id === 'G2');
const g3 = audit.checks.find(c => c.id === 'G3');
const report = {
  schemaVersion: 1,
  knownAnswerCases: audit.knownAnswerCases,
  wrong: g1?.observed ?? null,
  falsePositives: g2?.observed ?? null,
  falseNegatives: g3?.observed ?? null,
  verdict: audit.verdict
};
if (g1?.status !== 'pass' || g2?.status !== 'pass' || g3?.status !== 'pass') {
  console.error(JSON.stringify(report));
  process.exit(1);
}
if (write) {
  const dir = join(ROOT, 'documents/evalsutra/evidence');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'golden.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(`golden ok: ${report.knownAnswerCases} cases, 0 wrong`);
