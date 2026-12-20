// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const cli = join(root, 'packages/cli/evalsutra.mjs');

function runIn(cwd, ...a) {
  return spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8', cwd });
}

test('CLI runs from a path with spaces, Unicode, and nested folders', () => {
  const base = mkdtempSync(join(tmpdir(), 'es path '));
  const dir = join(base, '評 価 folder', 'nested dir');
  assert.match(dir, / /);
  assert.match(dir, /評/);
  mkdirSync(dir, { recursive: true });
  copyFileSync(join(root, 'suites/demo.json'), join(dir, 'suite.json'));
  copyFileSync(join(root, 'examples/demo-observations.json'), join(dir, 'observations.json'));
  const v = runIn(dir, 'validate', '--suite', join(dir, 'suite.json'));
  assert.equal(v.status, 0, v.stderr);
  const out = join(dir, 'out dir');
  const r = runIn(dir, 'run', '--suite', join(dir, 'suite.json'), '--observations', join(dir, 'observations.json'), '--out', out);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
  assert.equal(report.releaseGate, 'GO_CANDIDATE');
});

test('CLI accepts a long nested path', () => {
  const base = mkdtempSync(join(tmpdir(), 'es-long-'));
  let dir = base;
  for (let i = 0; i < 8; i++) dir = join(dir, `segment-${i}-abcdefghij`);
  mkdirSync(dir, { recursive: true });
  const suite = join(dir, 'suite.json');
  writeFileSync(suite, readFileSync(join(root, 'suites/demo.json')));
  const v = runIn(dir, 'validate', '--suite', suite);
  assert.equal(v.status, 0, v.stderr);
});
