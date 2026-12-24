#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Every GitHub Action must be pinned by a full commit SHA (docker:// images by sha256 digest).
// Offline and deterministic. Usage: node scripts/check-pinned-actions.mjs [--root <dir>]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function yamlFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return yamlFiles(p);
    return /\.ya?ml$/.test(name) ? [p] : [];
  });
}

export function findActionRefs(root) {
  const files = [
    ...yamlFiles(join(root, '.github/workflows')),
    ...yamlFiles(join(root, '.github/actions')),
    ...['action.yml', 'action.yaml'].map(n => join(root, n)).filter(p => existsSync(p))
  ];
  const refs = [];
  for (const file of files) {
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const code = line.replace(/(^|\s)#.*$/, '');
      for (const m of code.matchAll(/(?:^|[\s{,])uses:\s*["']?([^\s"'},]+)/g)) {
        const spec = m[1];
        const pinned = spec.startsWith('./') || (spec.startsWith('docker://') ? /@sha256:[0-9a-f]{64}$/.test(spec) : /@[0-9a-f]{40}$/.test(spec));
        refs.push({ file: relative(root, file).replace(/\\/g, '/'), spec, pinned });
      }
    }
  }
  return refs;
}

export function main(argv, { log = console.log, error = console.error } = {}) {
  const at = argv.indexOf('--root');
  const refs = findActionRefs(at >= 0 ? resolve(String(argv[at + 1])) : ROOT);
  if (!refs.length) { error('NOT_RUN: no action references found'); return 1; }
  const bad = refs.filter(r => !r.pinned);
  if (bad.length) { error(bad.map(r => `${r.file}: action not SHA-pinned: ${r.spec}`).join('\n')); return 1; }
  log(`pinned actions ok: ${refs.length} references`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
