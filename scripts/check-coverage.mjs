#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Runs node:test with coverage floors. Writes documents/evalsutra/evidence/coverage.json when --write is set.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LINES = 90;
const BRANCHES = 80;
const FUNCS = 80;
const write = process.argv.includes('--write');

const r = spawnSync(process.execPath, [
  '--test',
  '--test-concurrency=1',
  '--experimental-test-coverage',
  '--test-coverage-exclude=tests/**',
  '--test-coverage-exclude=scripts/**',
  '--test-coverage-exclude=documents/**',
  '--test-coverage-lines=' + LINES,
  '--test-coverage-branches=' + BRANCHES,
  '--test-coverage-functions=' + FUNCS,
  '--test-reporter=spec'
], { cwd: ROOT, encoding: 'utf8' });

const text = `${r.stdout ?? ''}${r.stderr ?? ''}`.replace(/\u001b\[[0-9;]*m/g, '');
process.stdout.write(r.stdout ?? '');
process.stderr.write(r.stderr ?? '');

const all = /all files\s*\|\s*([0-9.]+)\s*\|\s*([0-9.]+)\s*\|\s*([0-9.]+)/i.exec(text)
  ?? /#?\s*all files[^0-9]*([0-9.]+)[^0-9]+([0-9.]+)[^0-9]+([0-9.]+)/i.exec(text);
const summary = {
  lines: all ? Number(all[1]) : null,
  branches: all ? Number(all[2]) : null,
  functions: all ? Number(all[3]) : null,
  floors: { lines: LINES, branches: BRANCHES, functions: FUNCS },
  exitCode: r.status
};

if (write) {
  const dir = join(ROOT, 'documents/evalsutra/evidence');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'coverage.json'), JSON.stringify(summary, null, 2) + '\n');
}

if (r.status !== 0) process.exit(r.status ?? 1);
if (summary.lines !== null && (summary.lines < LINES || summary.branches < BRANCHES || summary.functions < FUNCS)) {
  console.error(`coverage below floor: ${JSON.stringify(summary)}`);
  process.exit(1);
}
console.log(`coverage ok: lines ${summary.lines ?? 'n/a'} branches ${summary.branches ?? 'n/a'} functions ${summary.functions ?? 'n/a'}`);
