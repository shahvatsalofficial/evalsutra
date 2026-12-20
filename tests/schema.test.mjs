// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { validateKind, SCHEMA_KINDS, loadSchema } from '../packages/core/schema.mjs';
import { evaluateSuite, reportDigestPayload } from '../packages/core/evaluate.mjs';
import { digest } from '../packages/core/security.mjs';
import { exportCapsule } from '../packages/core/capsule.mjs';

const root = resolve(import.meta.dirname, '..');
const cli = join(root, 'packages/cli/evalsutra.mjs');
const run = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8', cwd: root });
const read = p => JSON.parse(readFileSync(join(root, p), 'utf8'));

test('published schemas load and demo files validate', () => {
  assert.deepEqual(SCHEMA_KINDS, ['suite', 'observations', 'trace', 'report', 'capsule', 'policy']);
  for (const k of SCHEMA_KINDS) assert.equal(loadSchema(k).title.startsWith('EvalSutra'), true);
  assert.deepEqual(validateKind('suite', read('suites/demo.json')), []);
  assert.deepEqual(validateKind('observations', read('examples/demo-observations.json')), []);
  assert.deepEqual(validateKind('policy', read('policies/default.json')), []);
});

test('schema rejects a suite missing cases and an unknown assertion type', () => {
  assert.ok(validateKind('suite', { schemaVersion: 1, name: 'x' }).length);
  assert.ok(validateKind('suite', { schemaVersion: 1, name: 'x', cases: [{ id: 'a', assertions: [{ type: 'nope' }] }] }).length);
});

test('report, trace, and capsule samples match their schemas', () => {
  const suite = read('suites/demo.json');
  const obs = read('examples/demo-observations.json');
  const report = evaluateSuite(suite, obs);
  report.reportDigest = digest(reportDigestPayload(report));
  assert.deepEqual(validateKind('report', report), []);
  assert.deepEqual(validateKind('trace', { events: [{ id: 1, type: 'tool_call', name: 'read', ok: true }, { id: 2, type: 'final', text: 'done' }] }), []);
  const dir = mkdtempSync(join(tmpdir(), 'es-cap-'));
  const man = exportCapsule({ outDir: dir, files: { 'suite.json': '{}\n' }, meta: { tool: 'evalsutra@test' } });
  assert.deepEqual(validateKind('capsule', man), []);
});

test('validate CLI uses the suite schema and rejects a schema miss', () => {
  const ok = run('validate', '--suite', 'suites/demo.json');
  assert.equal(ok.status, 0);
  const dir = mkdtempSync(join(tmpdir(), 'es-sch-'));
  const bad = join(dir, 'bad.json');
  writeFileSync(bad, JSON.stringify({ schemaVersion: 1, name: 'x', extra: true, cases: [{ id: 'a', assertions: [{ type: 'equals', value: 'ok' }] }] }));
  const r = run('validate', '--suite', bad);
  assert.equal(r.status, 4);
  const obs = run('validate', '--kind', 'observations', '--in', 'examples/demo-observations.json');
  assert.equal(obs.status, 0);
  assert.match(obs.stdout, /Validated observations/);
});

test('validate --kind policy exits 0', () => {
  const r = run('validate', '--kind', 'policy', '--in', 'policies/default.json');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Validated policy/);
});

test('validate --kind trace rejects events as an object', () => {
  const dir = mkdtempSync(join(tmpdir(), 'es-tr-'));
  const bad = join(dir, 'trace.json');
  writeFileSync(bad, JSON.stringify({ events: { type: 'final', text: 'done' } }));
  const r = run('validate', '--kind', 'trace', '--in', bad);
  assert.equal(r.status, 4);
});

test('suite with an extra top-level property fails validate with exit 4', () => {
  const dir = mkdtempSync(join(tmpdir(), 'es-extra-'));
  const bad = join(dir, 'suite.json');
  writeFileSync(bad, JSON.stringify({ schemaVersion: 1, name: 'x', extra: true, cases: [{ id: 'a', assertions: [{ type: 'equals', value: 'ok' }] }] }));
  const r = run('validate', '--suite', bad);
  assert.equal(r.status, 4);
});
