// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Opt-in git history scan. Spawns git only when the user passes --history.
import { spawnSync } from 'node:child_process';
import { scanText, loadSecretRulesCached } from './secretscan.mjs';

export function scanHistory(cwd, opts = {}) {
  const r = spawnSync('git', ['-c', 'safe.directory=*', '-C', cwd, 'log', '-p', '--all', '--no-color', '--max-count=200'], {
    encoding: 'utf8',
    maxBuffer: 20_000_000,
    timeout: 20000
  });
  if (r.status !== 0) {
    const err = new Error('scan --history needs a git checkout and a working git binary');
    err.exitCode = 1;
    throw err;
  }
  const rules = opts.rules ?? loadSecretRulesCached();
  return scanText(String(r.stdout ?? ''), { ...opts, rules, file: 'git-history' });
}
