// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Property-based tests of the parts that read untrusted input. Fixed seed, so every run is the same.
// Run: npm ci --prefix fuzz --ignore-scripts && node fuzz/properties.js
// --planted-bad swaps in an escaper that does nothing; the run must then exit 1.
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { evaluateAssertion, evaluateSuite, unsafeRegex, validateSuite, ASSERTION_TYPES } from '../packages/core/evaluate.mjs';
import { analyzeTrace } from '../packages/core/trace.mjs';
import { redact } from '../packages/core/security.mjs';
import { toHtml, toJunit } from '../packages/reporters/index.mjs';

const planted = process.argv.includes('--planted-bad');
const run = { seed: 20261224, numRuns: 300 };
const STATUSES = ['pass', 'fail', 'inconclusive', 'error', 'skipped', 'not_supported'];
const hostile = fc.string({ maxLength: 40 }).map(s => `<x-fuzz a="${s}">${s}</x-fuzz>`);

const properties = {
  'validateSuite returns a list for any JSON value': fc.property(fc.jsonValue(), v => {
    assert.ok(Array.isArray(validateSuite(v)));
  }),
  'analyzeTrace answers or throws a typed error for any JSON value': fc.property(fc.jsonValue(), v => {
    try { assert.ok(STATUSES.includes(analyzeTrace(v).status)); }
    catch (err) { assert.ok(err.exitCode === 4 || /trace|events/i.test(err.message), err.stack); }
  }),
  'an accepted regex always grades to a known status': fc.property(fc.string({ unit: fc.constantFrom(...'ab.^$()[]{}|*+?\\'), maxLength: 24 }), p => {
    if (!unsafeRegex(p)) assert.ok(STATUSES.includes(evaluateAssertion({ type: 'regex', value: p }, { output: 'a'.repeat(64) }).status));
  }),
  'missing evidence is never a pass': fc.property(fc.constantFrom(...ASSERTION_TYPES), fc.jsonValue(), (type, value) => {
    const suite = { schemaVersion: 1, name: 'f', cases: [{ id: 'c', assertions: [{ type, value }] }] };
    if (validateSuite(suite).length === 0) assert.notEqual(evaluateSuite(suite, { cases: {} }).cases[0].status, 'pass');
  }),
  'reports never emit markup taken from input': fc.property(hostile, text => {
    const suite = { schemaVersion: 1, name: text, cases: [{ id: 'c', assertions: [{ type: 'equals', value: text }] }] };
    const report = evaluateSuite(suite, { cases: { c: { sourceType: 'actual_run', output: `${text}!` } } });
    const rendered = planted ? text : toHtml(report) + toJunit(report);
    assert.ok(!rendered.includes('<x-fuzz'));
  }),
  'redact removes a planted token wherever it sits': fc.property(fc.string(), fc.string(), (before, after) => {
    const token = ['ghp', 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8'].join('_');
    assert.ok(!redact(`${before} ${token} ${after}`).includes(token));
  })
};

let failed = 0;
for (const [name, property] of Object.entries(properties)) {
  try { fc.assert(property, run); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n${err.message}`); }
}
console.log(`fuzz: ${Object.keys(properties).length - failed} of ${Object.keys(properties).length} properties hold (seed ${run.seed}, ${run.numRuns} runs each)`);
process.exitCode = failed ? 1 : 0;
