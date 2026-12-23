// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { scanPathAsync } from '../packages/core/secretscan.mjs';

const root = resolve(import.meta.dirname, '..');

test('C3 scan of a 10000-file tree completes with a clean result', async () => {
  mkdirSync(join(root, 'artifacts'), { recursive: true });
  const dir = mkdtempSync(join(root, 'artifacts', 'es-10k-'));
  try {
    for (let i = 0; i < 10000; i++) writeFileSync(join(dir, `f${i}.txt`), 'clean file content for a 10000-file repo scan\n');
    assert.equal(readdirSync(dir).length, 10000);
    const t0 = Date.now();
    const findings = await scanPathAsync(dir);
    const elapsed = Date.now() - t0;
    assert.equal(findings.length, 0);
    console.log(`C3 10000-file scan took ${elapsed} ms (report-only on shared CI runners)`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
