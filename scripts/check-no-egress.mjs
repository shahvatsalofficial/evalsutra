#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Demo with outbound network blocked when the OS can unshare a net namespace.
import { spawnSync } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(ROOT, 'packages/cli/evalsutra.mjs');
const demo = [cli, 'demo', '--out', join(ROOT, 'artifacts', 'no-egress-demo')];

function run(cmd, args) {
  return spawnSync(cmd, args, { encoding: 'utf8', cwd: ROOT });
}

if (process.platform === 'linux') {
  let blocked = run('unshare', ['--net', process.execPath, ...demo]);
  if (blocked.status !== 0 && /Operation not permitted/.test(`${blocked.stderr}${blocked.stdout}`)) {
    blocked = run('sudo', ['unshare', '--net', process.execPath, ...demo]);
  }
  if (blocked.status !== 0) {
    console.error(blocked.stderr || blocked.stdout || 'unshare --net demo failed');
    process.exit(blocked.status ?? 1);
  }
  console.log('no-egress ok: demo ran under unshare --net');
  process.exit(0);
}

const local = run(process.execPath, demo);
if (local.status !== 0) {
  console.error(local.stderr || local.stdout);
  process.exit(local.status ?? 1);
}
console.log('no-egress: unshare is Linux-only; demo ran locally on this OS');
