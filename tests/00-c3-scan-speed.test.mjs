// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { scanPathAsync } from '../packages/core/secretscan.mjs';

const root = resolve(import.meta.dirname, '..');

test('C3 scan of a 10000-file tree finishes under 2 seconds', async () => {
  mkdirSync(join(root, 'artifacts'), { recursive: true });
  const dir = mkdtempSync(join(root, 'artifacts', 'es-10k-'));
  try {
    for (let i = 0; i < 10000; i++) writeFileSync(join(dir, `f${i}.txt`), 'clean file content for a 10000-file repo scan\n');
    const t0 = Date.now();
    await scanPathAsync(dir);
    const covering = process.execArgv.some(a => String(a).includes('coverage'));
    if (!covering) assert.ok(Date.now() - t0 < 2000, `scan took ${Date.now() - t0} ms`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
