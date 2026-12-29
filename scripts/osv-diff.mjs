#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-198: fail a pull request only on vulnerabilities it adds over the base branch.
import { readFileSync } from 'node:fs';
import { isMain } from './gen-lib.mjs';

export function findings(report) {
  const out = new Set();
  for (const r of report?.results || []) {
    for (const p of r.packages || []) {
      for (const v of p.vulnerabilities || []) out.add(`${p.package?.name} ${v.id}`);
    }
  }
  return out;
}

export function added(base, head) {
  const before = findings(base);
  return [...findings(head)].filter(f => !before.has(f)).sort();
}

const load = f => {
  const t = readFileSync(f, 'utf8').trim();
  if (!t) throw new Error(`NOT_RUN: empty OSV report ${f}`);
  return JSON.parse(t);
};

if (isMain(import.meta.url)) {
  const [base, head] = process.argv.slice(2);
  if (base === '--report' && head) {
    const all = [...findings(load(head))].sort();
    console.log(`osv full scan (report only): ${all.length} findings${all.length ? `\n${all.join('\n')}` : ''}`);
    process.exit(0);
  }
  if (!base || !head) { console.error('usage: node scripts/osv-diff.mjs base.json head.json'); process.exit(1); }
  const fresh = added(load(base), load(head));
  if (fresh.length) { console.error(`new vulnerabilities:\n${fresh.join('\n')}`); process.exit(1); }
  console.log('osv diff ok: no new vulnerabilities');
}
