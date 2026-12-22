#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// 10000 hostile inputs. Exit codes stay in 0-4. No stack traces. Seeded, no clock.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateSuite, readJson } from '../packages/core/evaluate.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(ROOT, 'packages/cli/evalsutra.mjs');
const dir = mkdtempSync(join(tmpdir(), 'es-fuzz-'));
const N = 10000;
let seed = 20261222;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed;
};

for (let i = 0; i < N; i++) {
  const kind = rnd() % 5;
  let suite;
  if (kind === 0) suite = { schemaVersion: 1, name: 'x', cases: [{ id: `c${i}`, assertions: [{ type: 'equals', value: '\u202e\u0000' }] }] };
  else if (kind === 1) suite = { schemaVersion: 1, name: 'x'.repeat(1 + (rnd() % 40)), cases: [] };
  else if (kind === 2) suite = JSON.parse('{"schemaVersion":1,"name":"n","cases":[{"id":"a","assertions":[{"type":"regex","value":"(a+)+$"}]}]}');
  else if (kind === 3) suite = { schemaVersion: 1, name: '../etc/passwd', cases: [{ id: 'a/b', assertions: [{ type: 'equals', value: 'x' }] }] };
  else suite = { schemaVersion: 1, name: 'ok', cases: [{ id: 'a', assertions: [{ type: 'equals', value: String(rnd()) }] }] };
  const errors = validateSuite(suite);
  if (!Array.isArray(errors)) {
    console.error('validateSuite did not return an array');
    process.exit(1);
  }
}

const bad = join(dir, 'bad.json');
writeFileSync(bad, '{');
for (let i = 0; i < 20; i++) {
  const p = spawnSync(process.execPath, [cli, 'validate', '--suite', bad], { encoding: 'utf8', cwd: ROOT });
  if (![0, 1, 2, 3, 4].includes(p.status)) {
    console.error(`hostile CLI exit ${p.status}`);
    process.exit(1);
  }
  if (/^\s*at\s/m.test(p.stderr)) {
    console.error('stack trace leaked');
    process.exit(1);
  }
}

try { readJson(bad); } catch (e) {
  if (!String(e.message).startsWith('cannot read JSON')) {
    console.error(e.message);
    process.exit(1);
  }
}

console.log(`hostile fuzz ok: ${N} in-process inputs, 20 CLI validates`);
