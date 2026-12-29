// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Re-grade a suite and compare case status against golden reports from released versions.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateSuite, verifyReport } from './evaluate.mjs';

export const RELEASED_VERSIONS = ['0.3.0', '0.3.1', '0.4.0', '0.5.0', '0.5.1', '0.5.2', '0.5.3', '0.5.4', '0.6.0', '0.7.0', '0.8.0', '0.8.1', '0.9.0', '0.9.1', '0.10.0'];

export function listGoldenReports(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(n => n.endsWith('.json')).sort().map(n => join(dir, n));
}

export function upgradeCheck({ suite, observations, reportsDir, provenance }) {
  const current = evaluateSuite(suite, observations, provenance, { now: 1 });
  const files = listGoldenReports(reportsDir);
  const rows = [];
  for (const file of files) {
    const old = JSON.parse(readFileSync(file, 'utf8'));
    const verified = verifyReport(old);
    const diffs = [];
    if (!verified.ok) diffs.push(`verify failed: ${verified.problems.join('; ')}`);
    const oldCases = new Map((old.cases ?? []).map(c => [c.id, c.status]));
    for (const c of current.cases) {
      if (!oldCases.has(c.id)) diffs.push(`new case ${c.id}`);
      else if (oldCases.get(c.id) !== c.status) diffs.push(`${c.id}: ${oldCases.get(c.id)} -> ${c.status}`);
    }
    if (old.releaseGate && old.releaseGate !== current.releaseGate) {
      diffs.push(`gate ${old.releaseGate} -> ${current.releaseGate}`);
    }
    rows.push({ file, versionHint: old.provenance?.tool ?? file, verified: verified.ok, diffs });
  }
  const names = files.map(f => f.replace(/\\/g, '/').split('/').pop());
  const missing = RELEASED_VERSIONS.filter(v => !names.includes(`${v}-demo.json`));
  return {
    currentGate: current.releaseGate,
    reports: rows,
    missing,
    ok: missing.length === 0 && rows.length > 0 && rows.every(r => r.verified && r.diffs.length === 0)
  };
}
