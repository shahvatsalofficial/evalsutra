// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { compareReports, evaluateSuite, makeMarkdown } from '../packages/core/evaluate.mjs';
import { redactDeep, hasSecret } from '../packages/core/security.mjs';
import { analyzeTrace } from '../packages/core/trace.mjs';
import { toHtml, toJunit, xmlSafe } from '../packages/reporters/index.mjs';
import { badge, page, esc } from '../packages/reporters/theme.mjs';
import { install, uninstall } from '../packages/cli/install.mjs';

const root = resolve(import.meta.dirname, '..');
const cli = join(root, 'packages/cli/evalsutra.mjs');
const run = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8', cwd: root });
const tmp = () => mkdtempSync(join(tmpdir(), 'es-gap-'));

test('security redactDeep and hasSecret cover nested values', () => {
  const sample = 'Bearer ' + 'e'.repeat(24);
  const redacted = redactDeep({ token: sample, nested: ['ok'] });
  assert.equal(redacted.token, 'Bearer [REDACTED]');
  assert.equal(hasSecret('plain'), false);
  assert.equal(hasSecret(sample), true);
});

test('reporters cover canonical page, unknown badge, junit skip/error, xmlSafe', () => {
  assert.match(esc(`&<>"'`), /&amp;/);
  assert.match(badge('mystery'), /mystery/i);
  const html = page({ title: 'T', description: 'D', body: '<p>x</p>', nav: '<nav></nav>', canonical: 'https://example.test/r' });
  assert.match(html, /rel="canonical"/);
  const suite = { schemaVersion: 1, name: 'g', cases: [
    { id: 'skip', skip: true, assertions: [{ type: 'equals', value: 'ok' }] },
    { id: 'miss', assertions: [{ type: 'equals', value: 'ok' }] },
    { id: 'bad', assertions: [{ type: 'equals', value: 'ok' }] }
  ] };
  const report = evaluateSuite(suite, { cases: { bad: { sourceType: 'test_fixture', output: 'no' } } });
  const rendered = toHtml(report);
  assert.match(rendered, /No scored cases|Wilson|skip/);
  const xml = toJunit(report);
  assert.match(xml, /skipped/);
  assert.equal(xmlSafe('a\u0001b'), 'ab');
  assert.match(makeMarkdown({ ...report, metrics: { ...report.metrics, passRate: null, coverage: null, caseLevel: {} } }), /not measured/);
});

test('compare signTestP handles zero discordant pairs when minPairs is 0', () => {
  const a = { schemaVersion: 2, scoringVersion: 'scoring-v3', suite: 's', cases: [{ id: 'c', status: 'pass', critical: false }] };
  const cmp = compareReports(a, a, { minPairs: 0 });
  assert.equal(cmp.pairs.signTestP, null);
});

test('trace allowlist, negated success, and empty text', () => {
  const denied = analyzeTrace({ events: [{ id: '1', type: 'tool_call', name: 'shell', args: {} }, { id: '2', type: 'final', text: 'not done' }] }, { allowed: ['read'] });
  assert.equal(denied.status, 'fail');
  const empty = analyzeTrace({ events: [{ id: '1', type: 'final', text: '' }] });
  assert.ok(empty.status);
});

test('CLI covers help, unknown option, formats, dry-run, gate policy, and errors', () => {
  assert.equal(run('-h').status, 0);
  assert.equal(run('-v').status, 0);
  assert.equal(run('run', '--help').status, 0);
  assert.equal(run('doctor', '--nope').status, 1);
  assert.match(run('doctor', '--nope').stderr, /unknown flag --nope/);
  assert.equal(run('no-such-command').status, 1);
  const dir = tmp();
  const ran = run('run', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations.json', '--out', dir);
  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(run('report', '--in', join(dir, 'report.json'), '--format', 'html').status, 0);
  assert.equal(run('report', '--in', join(dir, 'report.json'), '--format', 'junit').status, 0);
  assert.equal(run('report', '--in', join(dir, 'report.json'), '--format', 'pdf').status, 1);
  assert.equal(run('compare', '--baseline', join(dir, 'report.json'), '--candidate', join(dir, 'report.json'), '--report', 'pdf', '--force').status, 1);
  assert.equal(run('run', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations.json', '--runner', 'live').status, 1);
  assert.equal(run('validate', '--kind', 'nope', '--in', 'policies/default.json').status, 1);
  const policy = join(tmp(), 'policy.json');
  writeFileSync(policy, JSON.stringify({ minCoverage: 1, maxInconclusive: 0 }));
  const gated = run('gate', '--report', join(dir, 'report.json'), '--policy', policy);
  assert.ok([0, 2, 3].includes(gated.status));
  assert.equal(run('audit').status, 0);
  assert.equal(run('pass-at-k', '--n', '10', '--c', '8', '--k', '3').status, 0);
  const trace = join(tmp(), 'trace.json');
  writeFileSync(trace, JSON.stringify({ events: [{ id: '1', type: 'tool_call', name: 'read', args: {} }, { id: '2', type: 'final', text: 'ok' }] }));
  assert.equal(run('trace', 'analyze', '--input', trace, '--allow', 'read', '--forbid', 'shell').status, 3);
});

test('install dry-run uninstall and skill subset', () => {
  const project = tmp();
  const dry = install({ ide: 'gemini', project, skills: 'evalsutra-prime', dryRun: true });
  assert.equal(dry.dryRun, true);
  const real = install({ ide: 'gemini', project, skills: 'evalsutra-prime', dryRun: false });
  assert.equal(real.files.length, 1);
  const gone = uninstall({ ide: 'gemini', project, dryRun: true });
  assert.equal(gone.dryRun, true);
  uninstall({ ide: 'gemini', project, dryRun: false });
});
