// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Atomic file writes. A crash must not leave a partial report, and an existing
// evidence file is never replaced unless the caller passes force.
import { existsSync, mkdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomBytes } from 'node:crypto';

export function atomicWrite(path, body, { force = false } = {}) {
  if (typeof path !== 'string' || !path) throw new Error('atomicWrite needs a path');
  if (existsSync(path) && !force) {
    const err = new Error(`Refusing to overwrite ${path}. Pass --force to replace it.`);
    err.exitCode = 1;
    throw err;
  }
  mkdirSync(dirname(path), { recursive: true });
  const tmp = join(dirname(path), `.${randomBytes(8).toString('hex')}.tmp`);
  try {
    writeFileSync(tmp, body);
    renameSync(tmp, path);
  } catch (e) {
    try { unlinkSync(tmp); } catch { /* temp may already be gone */ }
    throw e;
  }
}
