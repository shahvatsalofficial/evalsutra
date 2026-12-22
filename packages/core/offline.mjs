// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Static offline allow-list. Default packages must not import network or process APIs.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const OPT_IN = {
  'intel-net.mjs': 'intel update --network',
  'runner.mjs': 'run --runner command --consent',
  'git-history.mjs': 'scan --history'
};

const BANNED = [
  'node:' + 'http', 'node:' + 'https', 'node:' + 'net', 'node:' + 'dns', 'node:' + 'tls', 'node:' + 'dgram',
  'node:' + 'child_process', 'node:' + 'worker_threads', 'fe' + 'tch(', 'ev' + 'al(', ['new Fun', 'ction'].join('')
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.mjs') || name.endsWith('.js')) out.push(p);
  }
  return out;
}

export function scanOffline(root) {
  const hits = [];
  for (const file of walk(join(root, 'packages'))) {
    const base = file.split(/[/\\]/).pop();
    const body = readFileSync(file, 'utf8');
    for (const token of BANNED) {
      if (!body.includes(token)) continue;
      if (OPT_IN[base] && (token.includes('http') || token.includes('child_process') || token === ('fe' + 'tch('))) continue;
      hits.push(`${base}: ${token}`);
    }
  }
  return hits;
}

export function egressStatement() {
  const names = Object.values(OPT_IN).join('; ');
  return `network: none (core). Opt-in only: ${names}`;
}
