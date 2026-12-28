#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// PR dry-run of npm publish. A version already on npm is a refused republish, not a pack failure.
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { npmCli } from './npm-cli.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const r = spawnSync(process.execPath, [npmCli(), 'publish', '--dry-run'], { cwd: ROOT, encoding: 'utf8' });
const text = `${r.stdout || ''}\n${r.stderr || ''}`;
process.stdout.write(r.stdout || '');
process.stderr.write(r.stderr || '');
if (r.status === 0) process.exit(0);
if (/cannot publish over the previously published versions/i.test(text)) {
  console.log('publish dry-run: pack succeeded; this version is already on npm and will not be republished');
  process.exit(0);
}
process.exit(r.status ?? 1);
