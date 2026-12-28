// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintText, lintTree, main } from '../scripts/check-lint.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const quiet = () => {};

test('lint: repository tree is clean (exit 0)', () => {
  assert.deepEqual(lintTree(root), []);
  const r = spawnSync(process.execPath, [join(root, 'scripts/check-lint.mjs')], { encoding: 'utf8', cwd: root });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /lint ok/);
});

test('lint: planted eval, var and loose equality fail (exit 1)', () => {
  const findings = lintText('var x = 1;\nif (x == 2) eval("x");\n', 'bad.mjs');
  assert.ok(findings.some(f => f.id === 'no-var'));
  assert.ok(findings.some(f => f.id === 'eqeq'));
  assert.ok(findings.some(f => f.id === 'no-eval'));
  assert.equal(main(['--planted-bad'], { log: quiet, error: quiet }), 1);
});

test('lint: === !== <= >= and strings are not findings', () => {
  const clean = 'const x = 1;\nif (x === 2 || x !== 3 || x <= 4 || x >= 0) console.log("a == b");\n';
  assert.deepEqual(lintText(clean), []);
});

test('lint: a planted file in a temp tree fails the tree walk', () => {
  const dir = mkdtempSync(join(tmpdir(), 'es-lint-tree-'));
  try {
    mkdirSync(join(dir, 'packages'), { recursive: true });
    writeFileSync(join(dir, 'packages', 'bad.mjs'), 'debugger;\n');
    const findings = lintTree(dir);
    assert.ok(findings.some(f => f.id === 'no-debugger'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
