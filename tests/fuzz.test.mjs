// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { unsafeRegex, evaluateAssertion, validateSuite } from '../packages/core/evaluate.mjs';
import { analyzeTrace } from '../packages/core/trace.mjs';
import { validateKind } from '../packages/core/schema.mjs';

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
}

test('A1 fuzz: random regexes never hang and unsafe nested patterns stay rejected', () => {
  const next = rng(20261220);
  const alphabet = 'ab.^$()[]{}|*+?\\';
  for (let i = 0; i < 80; i++) {
    let p = '';
    const n = 1 + Math.floor(next() * 24);
    for (let j = 0; j < n; j++) p += alphabet[Math.floor(next() * alphabet.length)];
    const t0 = Date.now();
    const unsafe = unsafeRegex(p);
    if (!unsafe) {
      const r = evaluateAssertion({ type: 'regex', value: p }, { output: 'a'.repeat(200) });
      assert.ok(['pass', 'fail', 'error', 'inconclusive'].includes(r.status));
    }
    assert.ok(Date.now() - t0 < 100, `regex fuzz hung on ${p}`);
  }
  for (const p of ['^((a+))+$', '^((a|aa))+$', '(a+)+$', '^(a|aa)+$']) assert.equal(unsafeRegex(p), true);
});

test('A5 fuzz: hostile suites, traces and schemas never throw an uncaught crash', () => {
  const next = rng(7);
  const junk = [null, 0, '', [], {}, { events: {} }, { events: [null, 1, 'x'] }, { schemaVersion: 1, name: 1, cases: 'no' }];
  for (const item of junk) {
    assert.ok(Array.isArray(validateSuite(item)));
    assert.ok(validateKind('suite', item).length >= 0);
    try { analyzeTrace(item); } catch (e) { assert.equal(e.exitCode === 4 || /trace/.test(String(e.message)), true); }
  }
  for (let i = 0; i < 40; i++) {
    const suite = { schemaVersion: 1, name: 'f', cases: [{ id: 'c' + i, assertions: [{ type: 'equals', value: String(next()) }] }] };
    assert.equal(validateSuite(suite).length, 0);
    const trace = { events: [{ type: 'tool_call', name: 't' + i, args: { n: next() }, ok: next() > 0.5 }, { type: 'final', text: next() > 0.5 ? 'done' : 'not done' }] };
    const res = analyzeTrace(trace);
    assert.ok(['pass', 'fail', 'inconclusive'].includes(res.status));
  }
});
