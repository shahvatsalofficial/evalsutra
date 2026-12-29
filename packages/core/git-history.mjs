// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Opt-in git history scan. Spawns git only when the user passes --history.
import { spawnSync } from 'node:child_process';
import { scanText, loadSecretRulesCached } from './secretscan.mjs';

const MAX_COMMITS = 200;

function gitLog(cwd, extra, maxBuffer) {
  const r = spawnSync('git', ['-c', 'safe.directory=*', '-C', cwd, 'log', '-p', '--all', '--no-color', ...extra], {
    encoding: 'utf8',
    maxBuffer,
    timeout: 60000
  });
  // spawnSync can return a little more than maxBuffer, so enforce the limit here too.
  if (r.status === 0 && Buffer.byteLength(r.stdout) > maxBuffer) return { status: null, error: { code: 'ENOBUFS' } };
  return r;
}

function failure(r) {
  const detail = r.error?.code || r.signal || (r.stderr || '').trim().split('\n')[0] || `exit ${r.status}`;
  const err = new Error(`scan --history needs a git checkout and a working git binary (${detail})`);
  err.exitCode = 1;
  return err;
}

// Read the history in slices when one buffer cannot hold it. A slice that is still too large is halved.
function* slices(cwd, maxBuffer) {
  let skip = 0, size = 20;
  while (skip < MAX_COMMITS) {
    const count = Math.min(size, MAX_COMMITS - skip);
    const r = gitLog(cwd, [`--skip=${skip}`, `--max-count=${count}`], maxBuffer);
    if (r.error?.code === 'ENOBUFS' && count > 1) { size = Math.ceil(count / 2); continue; }
    if (r.status !== 0) throw failure(r);
    const body = String(r.stdout ?? '');
    if (!body) return;
    yield body;
    skip += count;
  }
}

export function scanHistory(cwd, opts = {}) {
  const { maxBuffer = 64_000_000, ...scanOpts } = opts;
  const r = gitLog(cwd, [`--max-count=${MAX_COMMITS}`], maxBuffer);
  if (r.status !== 0 && r.error?.code !== 'ENOBUFS') throw failure(r);
  const rules = scanOpts.rules ?? loadSecretRulesCached();
  const scan = body => scanText(body, { ...scanOpts, rules, file: 'git-history' });
  if (r.status === 0) return scan(String(r.stdout ?? ''));
  const findings = [];
  let offset = 0;
  for (const body of slices(cwd, maxBuffer)) {
    for (const f of scan(body)) findings.push({ ...f, line: f.line + offset });
    // git log puts one blank line between commits.
    offset += body.split('\n').length;
  }
  return findings;
}
