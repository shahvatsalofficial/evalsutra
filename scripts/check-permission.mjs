#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Runs default CLI commands under the Node permission model. Tests that spawn
// child processes are out of scope: the permission job covers the product CLI.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(ROOT, 'packages/cli/evalsutra.mjs');
const outDir = join(ROOT, 'artifacts', 'perm-demo');
mkdirSync(join(ROOT, 'artifacts'), { recursive: true });

const perm = [
  '--permission',
  `--allow-fs-read=${ROOT}`,
  `--allow-fs-write=${join(ROOT, 'artifacts')}`
];

function run(args) {
  return spawnSync(process.execPath, [...perm, cli, ...args], { encoding: 'utf8', cwd: ROOT });
}

const jobs = [
  ['doctor'],
  ['offline-check'],
  ['docs'],
  ['demo', '--out', outDir]
];
const errors = [];
for (const args of jobs) {
  const r = run(args);
  if (r.status !== 0) errors.push(`${args.join(' ')} exit ${r.status}: ${(r.stderr || r.stdout).slice(0, 400)}`);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('permission model ok: doctor, offline-check, docs, demo');
