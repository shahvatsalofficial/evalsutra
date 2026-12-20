#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// In-repo mutation score for evaluate.mjs and trace.mjs. No extra packages.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FLOOR = 0.6;
const FILES = ['packages/core/evaluate.mjs', 'packages/core/trace.mjs'];
const MUTATIONS = [
  ['===', '!=='],
  ['!==', '==='],
  ['&&', '||'],
  ['||', '&&'],
  [' > ', ' >= '],
  [' < ', ' <= '],
  ['true', 'false'],
  ['false', 'true']
];
const TESTS = ['tests/evaluation.test.mjs', 'tests/coverage.test.mjs', 'tests/v2.test.mjs', 'tests/fuzz.test.mjs', 'tests/epic-b.test.mjs'];

function mutantsFor(rel) {
  const src = readFileSync(join(ROOT, rel), 'utf8');
  const out = [];
  for (const [from, to] of MUTATIONS) {
    let idx = 0;
    while (out.length < 12) {
      const at = src.indexOf(from, idx);
      if (at < 0) break;
      const next = src.slice(0, at) + to + src.slice(at + from.length);
      if (next !== src) out.push({ rel, from, to, at, body: next });
      idx = at + from.length;
    }
  }
  return out.slice(0, 12);
}

const mutants = FILES.flatMap(mutantsFor);
let killed = 0, survived = 0;
const survivors = [];

for (const m of mutants) {
  const path = join(ROOT, m.rel);
  const original = readFileSync(path, 'utf8');
  let r;
  try {
    writeFileSync(path, m.body);
    r = spawnSync(process.execPath, ['--test', ...TESTS], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
  } finally {
    writeFileSync(path, original);
  }
  if (r.status !== 0) killed++;
  else { survived++; survivors.push(`${m.rel} ${m.from}->${m.to} @${m.at}`); }
}

const total = killed + survived;
const score = total ? killed / total : 0;
const summary = { mutants: total, killed, survived, score, floor: FLOOR, survivors };
if (process.argv.includes('--write')) {
  const dir = join(ROOT, 'documents/evalsutra/evidence');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'mutation.json'), JSON.stringify(summary, null, 2) + '\n');
}
console.log(JSON.stringify(summary, null, 2));
if (score < FLOOR) {
  console.error(`mutation score ${score} < floor ${FLOOR}`);
  process.exit(1);
}
