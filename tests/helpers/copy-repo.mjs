// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Copies selected repo paths into a temp folder so a check can be run against a planted fault.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export function runScript(script, args = [], root) {
  const env = { ...process.env };
  if (root) env.EVALSUTRA_ROOT = root; else delete env.EVALSUTRA_ROOT;
  return spawnSync(process.execPath, [join(ROOT, script), ...args], { cwd: ROOT, encoding: 'utf8', env });
}

export function withCopy(paths, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'es-copy-'));
  try {
    for (const p of paths) {
      const from = join(ROOT, p);
      if (!existsSync(from)) continue;
      mkdirSync(dirname(join(dir, p)), { recursive: true });
      cpSync(from, join(dir, p), { recursive: true });
    }
    const edit = (p, change) => writeFileSync(join(dir, p), change(readFileSync(join(dir, p), 'utf8')));
    const editJson = (p, change) => edit(p, t => { const v = JSON.parse(t); return `${JSON.stringify(change(v) ?? v, null, 2)}\n`; });
    return fn({ dir, edit, editJson, remove: p => rmSync(join(dir, p), { recursive: true, force: true }) });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
