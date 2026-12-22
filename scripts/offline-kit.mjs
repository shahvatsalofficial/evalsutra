#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Builds a local offline kit: packed tarball plus SHA256SUMS. No registry.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, readdirSync, copyFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(ROOT, 'artifacts', 'offline-kit');
mkdirSync(out, { recursive: true });
const pack = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['pack', '--pack-destination', out], { encoding: 'utf8', cwd: ROOT });
if (pack.status !== 0) {
  console.error(pack.stderr || pack.stdout);
  process.exit(1);
}
const tgz = readdirSync(out).find(n => n.endsWith('.tgz'));
if (!tgz) {
  console.error('npm pack wrote no tarball');
  process.exit(1);
}
const hex = createHash('sha256').update(readFileSync(join(out, tgz))).digest('hex');
writeFileSync(join(out, 'SHA256SUMS'), `${hex}  ${tgz}\n`);
copyFileSync(join(ROOT, 'package.json'), join(out, 'package.json'));
console.log(`offline kit: ${tgz}`);
