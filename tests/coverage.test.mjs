// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { validateSuite, evaluateSuite, evaluateAssertion, compareReports, verifyReport, makeCompareMarkdown, unsafeRegex, toolMatches, readJson } from '../packages/core/evaluate.mjs';
import { exportCapsule, verifyCapsule } from '../packages/core/capsule.mjs';
import { toCompareHtml } from '../packages/reporters/index.mjs';
import { parseArgv, checkFlags, requireFlag, didYouMean } from '../packages/cli/args.mjs';

const root = resolve(import.meta.dirname, '..');
const cli = join(root, 'packages/cli/evalsutra.mjs');
const run = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8', cwd: root });
const tmp = () => mkdtempSync(join(tmpdir(), 'esc-'));

test('CLI help, version, matrix, init, compare report formats', () => {
  assert.equal(run('--help').status, 0);
  assert.equal(run('--version').status, 0);
  assert.equal(run('matrix').status, 0);
  const d = tmp();
  assert.equal(run('init', '--dir', d).status, 0);
  assert.equal(run('init', '--dir', d).status, 1);
  const out = tmp();
  run('run', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations.json', '--out', out);
  const md = run('compare', '--baseline', join(out, 'report.json'), '--candidate', join(out, 'report.json'), '--report', 'md', '--force');
  assert.equal(md.status, 0, md.stderr);
  assert.match(md.stdout, /Verdict/);
  const html = run('compare', '--baseline', join(out, 'report.json'), '--candidate', join(out, 'report.json'), '--report', 'html', '--force');
  assert.equal(html.status, 0, html.stderr);
  assert.match(html.stdout, /Comparison/);
});

test('gate waivers, maxFailures, and tag thresholds', () => {
  const future = new Date(Date.now() + 86400000).toISOString();
  const waived = evaluateSuite({
    schemaVersion: 1, name: 'w', gate: { minPassRate: 0, minCoverage: 0 },
    cases: [{ id: 'a', critical: true, assertions: [{ type: 'equals', value: 'ok' }] }],
    waivers: [{ caseId: 'a', expiresAt: future, reason: 'known' }]
  }, { cases: { a: { sourceType: 'test_fixture', output: 'no' } } });
  assert.notEqual(waived.releaseGate, 'NO_GO');
  const maxed = evaluateSuite({
    schemaVersion: 1, name: 'm', gate: { minPassRate: 0, minCoverage: 0, maxFailures: 0 },
    cases: [{ id: 'a', assertions: [{ type: 'equals', value: 'ok' }] }]
  }, { cases: { a: { sourceType: 'test_fixture', output: 'no' } } });
  assert.equal(maxed.releaseGate, 'NO_GO');
  const tagged = evaluateSuite({
    schemaVersion: 1, name: 't', gate: { minPassRate: 0, minCoverage: 0, tags: { sec: { minPassRate: 1 } } },
    cases: [{ id: 'a', tags: ['sec'], assertions: [{ type: 'equals', value: 'ok' }] }]
  }, { cases: { a: { sourceType: 'test_fixture', output: 'no' } } });
  assert.equal(tagged.releaseGate, 'NO_GO');
});

test('validateSuite rejects bad gate tags and waivers', () => {
  const base = { schemaVersion: 1, name: 'x', cases: [{ id: 'a', assertions: [{ type: 'equals', value: 'ok' }] }] };
  assert.ok(validateSuite({ ...base, gate: { maxFailures: -1 } }).length);
  assert.ok(validateSuite({ ...base, gate: { tags: [] } }).length);
  assert.ok(validateSuite({ ...base, gate: { tags: { sec: { minPassRate: 2 } } } }).length);
  assert.ok(validateSuite({ ...base, waivers: {} }).length);
  assert.ok(validateSuite({ ...base, waivers: [{ caseId: 'a' }] }).length);
  assert.ok(validateSuite('nope').length);
});

test('regex counted range, empty tool names, unsupported assertion', () => {
  assert.equal(unsafeRegex('a{1,25}'), true);
  assert.equal(unsafeRegex('a{2,4}'), false);
  assert.equal(toolMatches('', 'x'), false);
  assert.equal(evaluateAssertion({ type: 'nope' }, { output: 'x' }).status, 'not_supported');
});

test('verifyReport rejects incomplete reports and metric drift', () => {
  assert.equal(verifyReport(null).ok, false);
  const r = evaluateSuite({ schemaVersion: 1, name: 'x', cases: [{ id: 'a', assertions: [{ type: 'equals', value: 'ok' }] }] }, { cases: { a: { sourceType: 'test_fixture', output: 'ok' } } });
  r.reportDigest = '00';
  r.metrics.passed = 0;
  assert.equal(verifyReport(r).ok, false);
});

test('compare reports a sign-test p-value when enough pairs change', () => {
  const mk = (status, id) => ({ id, status, critical: false });
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const a = { schemaVersion: 2, scoringVersion: 'scoring-v3', suite: 's', cases: ids.map(id => mk('pass', id)) };
  const b = { schemaVersion: 2, scoringVersion: 'scoring-v3', suite: 's', cases: ids.map(id => mk('fail', id)) };
  const cmp = compareReports(a, b, { minPairs: 5 });
  assert.equal(cmp.verdict, 'FAIL');
  assert.equal(typeof cmp.pairs.signTestP, 'number');
  assert.ok(cmp.pairs.signTestP > 0 && cmp.pairs.signTestP <= 1);
});

test('compare confounders for scoring and critical set', () => {
  const a = { schemaVersion: 2, scoringVersion: 'scoring-v3', suite: 's', cases: [{ id: 'c', status: 'pass', critical: true }] };
  const b = { schemaVersion: 2, scoringVersion: 'scoring-v2', suite: 's', cases: [{ id: 'c', status: 'pass', critical: false }] };
  const cmp = compareReports(a, b, { minPairs: 1 });
  assert.ok(cmp.confounders.some(x => /scoringVersion|critical/.test(x)));
  assert.match(makeCompareMarkdown(cmp), /Verdict/);
  assert.match(toCompareHtml(cmp), /Comparison/);
});

test('capsule missing manifest, extra dir, expect digest, missing file', () => {
  const dir = tmp();
  assert.throws(() => verifyCapsule(dir));
  exportCapsule({ outDir: dir, files: { 'a.txt': 'hello' }, meta: {} });
  mkdirSync(join(dir, 'nested'));
  assert.equal(verifyCapsule(dir).ok, false);
  const dir2 = tmp();
  const m = exportCapsule({ outDir: dir2, files: { 'a.txt': 'hello' }, meta: {} });
  assert.equal(verifyCapsule(dir2, { expectDigest: m.manifestDigest }).ok, true);
  assert.equal(verifyCapsule(dir2, { expectDigest: '00' }).ok, false);
});

test('readJson rejects oversized and deep JSON', () => {
  const f = join(tmp(), 'deep.json');
  let v = 1;
  for (let i = 0; i < 40; i++) v = { n: v };
  writeFileSync(f, JSON.stringify(v));
  assert.throws(() => readJson(f));
});

test('argv parser covers equals, unknown short flags, and requireFlag', () => {
  const p = parseArgv(['--suite=a.json', '--', 'rest']);
  assert.equal(p.flags.suite, 'a.json');
  assert.deepEqual(p.positional, ['rest']);
  assert.ok(parseArgv(['-x']).unknown.length);
  assert.ok(checkFlags('run', { nope: true })[0].includes('unknown'));
  assert.equal(didYouMean('zzzzzzzz', ['suite']), null);
  assert.throws(() => requireFlag({}, 'suite'));
  assert.throws(() => requireFlag({ suite: true }, 'suite'));
});
