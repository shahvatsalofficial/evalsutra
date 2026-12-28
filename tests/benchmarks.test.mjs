// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { benchmarkResult, countsOf } from '../scripts/run-benchmarks.mjs';
import { renderBenchmarksPage } from '../scripts/build-benchmarks.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('OSC-11 two benchmark runs keep the same counts', () => {
  const a = countsOf(benchmarkResult());
  const b = countsOf(benchmarkResult());
  assert.deepEqual(a, b);
  const committed = JSON.parse(readFileSync(join(root, 'benchmarks/results.json'), 'utf8'));
  assert.deepEqual(countsOf(committed), a);
  const check = spawnSync(process.execPath, [join(root, 'scripts/run-benchmarks.mjs'), '--check'], { encoding: 'utf8', cwd: root });
  assert.equal(check.status, 0, check.stderr);
});

test('OSC-11 page numbers match results.json and planted drift exits 1', () => {
  const clean = spawnSync(process.execPath, [join(root, 'scripts/check-benchmarks.mjs')], { encoding: 'utf8', cwd: root });
  assert.equal(clean.status, 0, clean.stderr);
  const page = spawnSync(process.execPath, [join(root, 'scripts/build-benchmarks.mjs'), '--check'], { encoding: 'utf8', cwd: root });
  assert.equal(page.status, 0, page.stderr);
  const dir = mkdtempSync(join(tmpdir(), 'es-bench-'));
  try {
    mkdirSync(join(dir, 'benchmarks'), { recursive: true });
    mkdirSync(join(dir, 'documents/evalsutra'), { recursive: true });
    const data = JSON.parse(readFileSync(join(root, 'benchmarks/results.json'), 'utf8'));
    writeFileSync(join(dir, 'benchmarks/results.json'), JSON.stringify(data));
    writeFileSync(join(dir, 'documents/evalsutra/25-benchmarks.md'), renderBenchmarksPage({ ...data, cases: data.cases + 1 }));
    writeFileSync(join(dir, 'README.md'), 'see 25-benchmarks\n');
    writeFileSync(join(dir, 'documents/evalsutra/18-compare.md'), 'see 25-benchmarks\n');
    const bad = spawnSync(process.execPath, [join(root, 'scripts/check-benchmarks.mjs')], { encoding: 'utf8', cwd: dir, env: { ...process.env, EVALSUTRA_ROOT: dir } });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /benchmarks page missing Cases=/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
