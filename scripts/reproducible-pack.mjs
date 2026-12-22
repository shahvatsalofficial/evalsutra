#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function npmCli() {
  const candidates = [
    join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    join(dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js')
  ];
  const found = candidates.find(p => existsSync(p));
  if (!found) throw new Error('npm-cli.js not found next to this Node install');
  return found;
}

function packOnce() {
  const dir = mkdtempSync(join(tmpdir(), 'es-pack-'));
  const r = spawnSync(process.execPath, [npmCli(), 'pack', '--pack-destination', dir], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(r.stderr || r.stdout || 'npm pack failed');
  }
  const tgz = readdirSync(dir).find(n => n.endsWith('.tgz'));
  const hex = createHash('sha256').update(readFileSync(join(dir, tgz))).digest('hex');
  rmSync(dir, { recursive: true, force: true });
  return hex;
}
const a = packOnce();
const b = packOnce();
if (a !== b) {
  console.error(`reproducible pack mismatch ${a} != ${b}`);
  process.exit(1);
}
console.log(`reproducible pack ok: ${a}`);
