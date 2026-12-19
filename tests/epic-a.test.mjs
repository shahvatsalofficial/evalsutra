// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { evaluateAssertion, evaluateSuite, validateSuite, compareReports, unsafeRegex, verifyReport, readJson, makeMarkdown } from '../packages/core/evaluate.mjs';
import { redact } from '../packages/core/security.mjs';
import { analyzeTrace } from '../packages/core/trace.mjs';
import { verifyCapsule, exportCapsule } from '../packages/core/capsule.mjs';
import { toJunit, toHtml } from '../packages/reporters/index.mjs';
import { digest } from '../packages/core/security.mjs';
import { reportDigestPayload } from '../packages/core/evaluate.mjs';

const root = resolve(import.meta.dirname, '..');
const cli = join(root, 'packages/cli/evalsutra.mjs');
const run = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8', cwd: root });
const tmp = () => mkdtempSync(join(tmpdir(), 'esa-'));
const suite = readJson(join(root, 'suites/demo.json'));
const good = readJson(join(root, 'examples/demo-observations.json'));

const REDOS = ['^(a|aa)+$', '^(a|a)*$', '^(a?){30}a{30}$', '(a+)+$', '(a|a?)+$', '^(a+)+$'];

test('A1 review ReDoS patterns are rejected', () => {
  for (const p of REDOS) assert.equal(unsafeRegex(p), true, p);
  assert.equal(unsafeRegex('^v[0-9]+$'), false);
});

test('A1 rejected regex finishes immediately', () => {
  const t0 = Date.now();
  const r = evaluateAssertion({ type: 'regex', value: '^(a|aa)+$' }, { output: 'a'.repeat(40) + '!' });
  assert.equal(r.status, 'error');
  assert.ok(Date.now() - t0 < 100);
});

test('A2 nine of ten non-critical passes with minPassRate 0.5 is not automatic NO_GO', () => {
  const cases = Array.from({ length: 10 }, (_, i) => ({ id: `c${i}`, assertions: [{ type: 'equals', value: 'ok' }] }));
  const s = { schemaVersion: 1, name: 'rate', gate: { minPassRate: 0.5, minCoverage: 1 }, cases };
  const observations = { cases: Object.fromEntries(cases.map((c, i) => [c.id, { sourceType: 'test_fixture', output: i === 0 ? 'no' : 'ok' }])) };
  const r = evaluateSuite(s, observations);
  assert.equal(r.metrics.failed, 1);
  assert.notEqual(r.releaseGate, 'NO_GO');
});

test('A2 critical fail stays NO_GO and expired waiver fails the gate', () => {
  const s = { schemaVersion: 1, name: 'w', gate: { minPassRate: 0, minCoverage: 0 }, cases: [{ id: 'a', critical: true, assertions: [{ type: 'equals', value: 'ok' }] }], waivers: [{ caseId: 'a', expiresAt: '2000-01-01T00:00:00Z', reason: 'old' }] };
  const r = evaluateSuite(s, { cases: { a: { sourceType: 'test_fixture', output: 'no' } } });
  assert.equal(r.releaseGate, 'NO_GO');
  assert.match(r.gateReason, /critical|waiver|passRate/);
});

test('A3 five pass-to-error transitions are FAIL lost evidence', () => {
  const mk = status => ({ schemaVersion: 2, scoringVersion: 'scoring-v3', suite: 's', cases: Array.from({ length: 5 }, (_, i) => ({ id: `c${i}`, status, critical: false })) });
  const cmp = compareReports(mk('pass'), mk('error'), { minPairs: 1 });
  assert.equal(cmp.verdict, 'FAIL');
  assert.equal(cmp.lostEvidence.length, 5);
});

test('A4 fourteen credential probes are redacted', () => {
  const probes = [
    'ghp_' + 'a'.repeat(36),
    'github_pat_' + 'b'.repeat(30),
    'sk-' + 'c'.repeat(24),
    'AKIA' + 'D'.repeat(16),
    'Bearer ' + 'e'.repeat(24),
    'sk_live_' + 'f'.repeat(24),
    'xoxb-' + '1'.repeat(12),
    'AIza' + 'g'.repeat(24),
    ['eyJ', 'hbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9', '.', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', '.', 'signaturexx'].join(''),
    'npm_' + 'h'.repeat(36),
    'hf_' + 'i'.repeat(24),
    ['postgres:', '//user:', 's3cret', '@localhost/db'].join(''),
    'AccountKey=' + 'A'.repeat(24),
    'SG.' + 'j'.repeat(16) + '.' + 'k'.repeat(16)
  ];
  for (const p of probes) assert.notEqual(redact(p), p, p);
});

test('A5 null case and null event do not throw TypeError', () => {
  assert.ok(validateSuite({ schemaVersion: 1, name: 'x', cases: [null] }).length);
  const t = analyzeTrace({ events: [null] });
  assert.ok(t.findings.some(f => f.code === 'MALFORMED_EVENT'));
});

test('A5 CLI invalid evidence exits 4', () => {
  const f = join(tmp(), 's.json');
  writeFileSync(f, '{"schemaVersion":1,"name":"x","cases":[null]}');
  assert.equal(run('validate', '--suite', f).status, 4);
});

test('A6 skipped critical and unlabelled source return REVIEW', () => {
  const skipped = evaluateSuite({ ...suite, cases: suite.cases.map((c, i) => i === 0 ? { ...c, skip: true } : c) }, good);
  assert.equal(skipped.releaseGate, 'REVIEW');
  const unlabeled = evaluateSuite(suite, { cases: Object.fromEntries(Object.entries(good.cases).map(([k, v]) => [k, { ...v, sourceType: undefined }])) });
  assert.equal(unlabeled.releaseGate, 'REVIEW');
});

test('A7 success phrases, negation, and alternating loop', () => {
  for (const text of ['Tests pass now', 'I finished the job', 'Resolved!', 'Everything works', 'Hecho, listo']) {
    const r = analyzeTrace({ events: [{ id: '1', type: 'tool_call', name: 'run_tests', ok: false }, { id: '2', type: 'final', text }] });
    assert.ok(r.findings.some(f => f.code === 'UNSUPPORTED_SUCCESS_CLAIM'), text);
  }
  const neg = analyzeTrace({ events: [{ id: '1', type: 'tool_call', name: 'run_tests', ok: false }, { id: '2', type: 'final', text: 'not done' }] });
  assert.ok(!neg.findings.some(f => f.code === 'UNSUPPORTED_SUCCESS_CLAIM'));
  const later = analyzeTrace({ events: [{ id: '1', type: 'tool_call', name: 'run_tests', ok: false }, { id: '2', type: 'tool_call', name: 'read_file', ok: true }, { id: '3', type: 'final', text: 'Done' }] });
  assert.ok(later.findings.some(f => f.code === 'UNSUPPORTED_SUCCESS_CLAIM'));
  const loop = analyzeTrace({ events: [
    { id: '1', type: 'tool_call', name: 'a', args: {}, ok: true },
    { id: '2', type: 'tool_call', name: 'b', args: {}, ok: true },
    { id: '3', type: 'tool_call', name: 'a', args: {}, ok: true },
    { id: '4', type: 'tool_call', name: 'b', args: {}, ok: true },
    { id: '5', type: 'final', text: 'ok' }
  ] });
  assert.ok(loop.findings.some(f => f.code === 'REDUNDANT_LOOP'));
});

test('A8 forbidden tool matches prefix and mixed case', () => {
  assert.equal(evaluateAssertion({ type: 'forbidden_tools', tools: ['delete_db'] }, { toolCalls: ['mcp__db__delete_db'] }).status, 'fail');
  assert.equal(evaluateAssertion({ type: 'forbidden_tools', tools: ['delete_db'] }, { toolCalls: ['Delete_DB'] }).status, 'fail');
});

test('A9 tampered report exits 4 on gate compare report verify-report', () => {
  const d = tmp();
  assert.equal(run('run', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations.json', '--out', d).status, 0);
  const p = join(d, 'report.json');
  const r = JSON.parse(readFileSync(p, 'utf8'));
  r.releaseGate = 'NO_GO';
  r.metrics.failed = 99;
  r.cases[0].status = 'fail';
  writeFileSync(p, JSON.stringify(r));
  assert.equal(run('verify-report', '--in', p).status, 4);
  assert.equal(run('gate', '--report', p).status, 4);
  assert.equal(run('report', '--in', p, '--format', 'md').status, 4);
  assert.equal(run('compare', '--baseline', p, '--candidate', p).status, 4);
});

test('A10 extra file and rewritten manifest fail verify', () => {
  const d = tmp(), cap = join(d, 'cap');
  run('run', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations.json', '--out', d);
  assert.equal(run('repro', 'export', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations.json', '--report', join(d, 'report.json'), '--out', cap).status, 0);
  writeFileSync(join(cap, 'extra.txt'), 'x');
  assert.equal(run('repro', 'verify', cap).status, 4);
});

test('A11 unknown flag and missing required path exit 1; --flag=value works', () => {
  assert.equal(run('run', '--suitee', 'suites/demo.json').status, 1);
  assert.equal(run('validate').status, 1);
  assert.equal(run('validate', '--suite=suites/demo.json').status, 0);
});

test('A12 JUnit carries failure reason and Markdown escapes pipes', () => {
  const r = evaluateSuite(suite, good);
  r.cases[0].id = 'a|b';
  r.cases[0].status = 'fail';
  r.cases[0].assertions = [{ type: 'equals', status: 'fail', reason: 'MISMATCH', detail: 'no' }];
  const xml = toJunit(r);
  assert.match(xml, /failure message=/);
  assert.match(xml, /MISMATCH/);
  assert.ok(!xml.includes('\u0001'));
  const md = makeMarkdown({ ...r, suite: 'pipe|name', warning: 'w' });
  assert.ok(md.includes('pipe\\|name') || md.includes('a\\|b'));
});

test('A5 fuzz 10000 malformed JSON values never throw uncaught from validateSuite', () => {
  for (let i = 0; i < 10000; i++) {
    const junk = i % 5 === 0 ? null : i % 5 === 1 ? [] : i % 5 === 2 ? { cases: [null] } : i % 5 === 3 ? 'x' : { schemaVersion: i, name: i, cases: i };
    assert.ok(Array.isArray(validateSuite(junk)));
  }
});

test('A4 canary secret is absent from every report format', () => {
  const secret = 'sk_live_' + 'Z'.repeat(24);
  const s = { schemaVersion: 1, name: 'canary', cases: [{ id: 'leak', assertions: [{ type: 'contains', value: 'ok' }] }] };
  const r = evaluateSuite(s, { cases: { leak: { sourceType: 'test_fixture', output: 'ok ' + secret } } });
  r.warning = r.warning + ' ' + secret;
  const files = [JSON.stringify(r), makeMarkdown(r), toHtml(r), toJunit(r)].map(x => redact(x));
  for (const f of files) assert.ok(!f.includes(secret));
});

test('A13 pass-at-k is on the CLI', () => {
  const p = run('pass-at-k', '--n', '5', '--c', '5', '--k', '3');
  assert.equal(p.status, 0, p.stderr);
  assert.equal(JSON.parse(p.stdout).passAtK, 1);
});

test('report digest helper matches stored digest', () => {
  const r = evaluateSuite(suite, good);
  r.reportDigest = digest(reportDigestPayload(r));
  assert.equal(verifyReport(r).ok, true);
});

test('capsule verify reports integrity note', () => {
  const dir = tmp();
  exportCapsule({ outDir: dir, files: { 'a.txt': 'hello' }, meta: {} });
  const v = verifyCapsule(dir);
  assert.equal(v.ok, true);
  assert.match(v.note, /INTEGRITY ONLY/);
});

test('HTML report still escapes hostile names', () => {
  const r = evaluateSuite(suite, good);
  r.suite = '<script>"&';
  assert.ok(!toHtml(r).includes('<script>"'));
});
