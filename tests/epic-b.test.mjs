// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unsafeRegex } from '../packages/core/evaluate.mjs';
import { analyzeTrace } from '../packages/core/trace.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const runRelease = (args = [], env = {}) => spawnSync(process.execPath, [join(ROOT, 'scripts/check-release.mjs'), ...args], {
  encoding: 'utf8',
  env: { ...process.env, ...env }
});

test('regex guard treats quantified alternation and nested quantifiers as unsafe', () => {
  assert.equal(unsafeRegex('^(a|b)+$'), true);
  assert.equal(unsafeRegex('(a+)+$'), true);
  assert.equal(unsafeRegex('(a*)*$'), true);
  assert.equal(unsafeRegex('(a?)+$'), true);
  assert.equal(unsafeRegex('(a{2})+$'), true);
  assert.equal(unsafeRegex('^v[0-9]+$'), false);
  assert.equal(unsafeRegex('^(abc)+$'), false);
});

test('trace loop limit fires on the third identical call, not the second', () => {
  const call = (id) => ({ id, type: 'tool_call', name: 'read', args: { p: 1 }, ok: true });
  const two = analyzeTrace({ events: [call(1), call(2), { id: 3, type: 'final', text: 'ok' }] });
  const three = analyzeTrace({ events: [call(1), call(2), call(3), { id: 4, type: 'final', text: 'ok' }] });
  assert.equal(two.findings.some(f => f.code === 'REDUNDANT_LOOP'), false);
  assert.equal(three.findings.some(f => f.code === 'REDUNDANT_LOOP'), true);
});

test('alternating A-B-A-B loop is flagged only when names match the pattern', () => {
  const ev = (id, name) => ({ id, type: 'tool_call', name, args: { n: id }, ok: true });
  const loop = analyzeTrace({ events: [ev(1, 'a'), ev(2, 'b'), ev(3, 'a'), ev(4, 'b'), { id: 5, type: 'final', text: 'ok' }] });
  const mixed = analyzeTrace({ events: [ev(1, 'a'), ev(2, 'b'), ev(3, 'a'), ev(4, 'c'), { id: 5, type: 'final', text: 'ok' }] });
  assert.equal(loop.findings.some(f => f.code === 'REDUNDANT_LOOP'), true);
  assert.equal(mixed.findings.some(f => f.code === 'REDUNDANT_LOOP'), false);
});

test('missing tool ok status is RESULT_UNKNOWN; explicit ok is not', () => {
  const unknown = analyzeTrace({ events: [{ id: 1, type: 'tool_call', name: 'read' }, { id: 2, type: 'final', text: 'ok' }] });
  const known = analyzeTrace({ events: [{ id: 1, type: 'tool_call', name: 'read', ok: true }, { id: 2, type: 'final', text: 'ok' }] });
  assert.equal(unknown.findings.some(f => f.code === 'RESULT_UNKNOWN'), true);
  assert.equal(known.findings.some(f => f.code === 'RESULT_UNKNOWN'), false);
});

test('check-release ignores pull-request ref names and still rejects a wrong version tag', () => {
  const pr = runRelease([], { GITHUB_REF_NAME: '7/merge', RELEASE_TAG: '' });
  assert.equal(pr.status, 0, pr.stderr);
  const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
  const ok = runRelease([`v${version}`]);
  assert.equal(ok.status, 0, ok.stderr);
  const bad = runRelease(['v0.0.0']);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /tag 0\.0\.0 != package\.json/);
});
