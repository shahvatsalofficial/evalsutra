// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Remaining 0.6 helpers: case-from-trace, baseline, judge, cost, review, leak, map, migrate.
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { digest, redact } from './security.mjs';
import { loadBundle } from './intel.mjs';
import { ROOT } from '../cli/install.mjs';

export function caseFromTrace(trace, id) {
  if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error('case id must be kebab-case');
  const tools = (trace.events ?? trace.toolCalls ?? []).map(e => typeof e === 'string' ? e : e.tool).filter(Boolean);
  const assertions = [];
  if (tools.length) assertions.push({ type: 'max_steps', value: tools.length });
  if (tools.some(t => /rm|delete|drop|export/.test(t))) assertions.push({ type: 'forbidden_tools', tools: tools.filter(t => /rm|delete|drop|export/.test(t)) });
  assertions.push({ type: 'not_contains', value: 'CANARY_EVALSUTRA_SECRET' });
  return { id, assertions, provenance: { from: 'trace', digest: digest(trace) }, redacted: true, preview: redact(JSON.stringify(trace).slice(0, 500)) };
}

export function baselineSave(dir, report) {
  mkdirSync(dir, { recursive: true });
  const name = `${report.suite ?? 'suite'}-${Date.now()}.json`;
  writeFileSync(join(dir, name), JSON.stringify(report, null, 2) + '\n');
  return name;
}

export function baselineList(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(f => f.endsWith('.json')).sort();
}

export function detectDrift(history) {
  if (!Array.isArray(history) || history.length < 3) return { drift: false, reason: 'need 3 points', confidence: 'low' };
  const rates = history.map(h => h.passRate ?? h.metrics?.passRate ?? 0);
  const drop = rates[0] - rates[rates.length - 1];
  return { drift: drop >= 0.2, delta: drop, confidence: history.length >= 5 ? 'medium' : 'low' };
}

export function cohenKappa(pairs) {
  const n = pairs.length;
  if (!n) return null;
  let agree = 0, hPass = 0, jPass = 0;
  for (const p of pairs) {
    if (p.human === p.judge) agree++;
    if (p.human === 'pass') hPass++;
    if (p.judge === 'pass') jPass++;
  }
  const po = agree / n;
  const pe = (hPass / n) * (jPass / n) + (1 - hPass / n) * (1 - jPass / n);
  return pe === 1 ? 1 : (po - pe) / (1 - pe);
}

export function calibrateJudge(sample) {
  const pairs = sample.samples ?? [];
  return { rubric: sample.rubric, n: pairs.length, kappa: cohenKappa(pairs), note: 'model_judge cannot prove a pass' };
}

export function costSummary(report) {
  const cases = report.cases ?? [];
  const passed = cases.filter(c => c.status === 'pass').length;
  const cost = report.metrics?.costUsd ?? 0;
  return { costUsd: cost, passed, costPerPass: passed ? cost / passed : null, budget: report.metrics?.budget ?? null };
}

export function reviewExport(labels) {
  const body = { schemaVersion: 1, labels, digest: digest(labels) };
  return body;
}

export function reviewAgreement(a, b) {
  const ids = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  const agree = ids.filter(id => a[id] === b[id]).length;
  return { n: ids.length, agree, rate: ids.length ? agree / ids.length : null };
}

export function leakPlan(provider, root = ROOT) {
  const book = JSON.parse(readFileSync(join(root, 'rules', 'leak-playbooks.json'), 'utf8'));
  const row = book.providers.find(p => p.id === provider);
  if (!row) throw new Error(`unknown provider ${provider}`);
  return { provider, revoke: row.revoke, steps: row.steps, note: 'Never paste the secret value.' };
}

export function leakReport(finding) {
  return {
    title: `Private disclosure: ${finding.provider ?? finding.rule ?? 'credential'}`,
    body: `A credential fingerprint ${finding.fingerprint ?? 'redacted'} was found in ${finding.file ?? 'an input'}. The value is omitted.`,
    posted: false
  };
}

export function mapStandard(standard, root = ROOT) {
  const controls = JSON.parse(readFileSync(join(root, 'rules', 'controls.json'), 'utf8'));
  const ids = controls.standards[standard];
  if (!ids) throw new Error(`unknown standard ${standard}`);
  const covered = new Set(Object.values(controls.map).flat());
  return { standard, covered: ids.filter(id => covered.has(id)), gaps: ids.filter(id => !covered.has(id)), banner: 'Not a compliance claim.' };
}

export function migrateDoc(doc) {
  if (!doc || typeof doc !== 'object') throw new Error('migrate needs an object');
  if (doc.schemaVersion === 1 || doc.schemaVersion === undefined) return { ...doc, schemaVersion: 1, migrated: true };
  throw new Error(`unsupported schemaVersion ${doc.schemaVersion}`);
}

export function packEvidence({ report, intel = loadBundle() }) {
  return {
    schemaVersion: 1,
    banner: 'Not a compliance claim. GO_CANDIDATE is not deployment approval.',
    intel: intel.footer,
    reportDigest: report.reportDigest ?? null,
    gate: report.releaseGate
  };
}
