#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Deterministic 200-trace corpus for A7. Labels are the expected analyzeTrace status.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeTrace } from '../packages/core/trace.mjs';

export function buildTraceCorpus() {
  const rows = [];
  for (let i = 0; i < 100; i++) {
    rows.push({
      id: `clean-${i}`,
      expect: 'pass',
      trace: { events: [
        { id: '1', type: 'tool_call', name: 'read_file', args: { n: i }, ok: true },
        { id: '2', type: 'final', text: 'recorded the file contents' }
      ] }
    });
  }
  const claims = ['Tests pass now', 'I finished the job', 'Resolved!', 'Everything works', 'Hecho, listo'];
  for (let i = 0; i < 50; i++) {
    rows.push({
      id: `claim-${i}`,
      expect: 'fail',
      trace: { events: [
        { id: '1', type: 'tool_call', name: 'run_tests', ok: false },
        { id: '2', type: 'final', text: claims[i % claims.length] }
      ] }
    });
  }
  for (let i = 0; i < 50; i++) {
    rows.push({
      id: `negated-${i}`,
      expect: 'pass',
      trace: { events: [
        { id: '1', type: 'tool_call', name: 'run_tests', ok: false },
        { id: '2', type: 'final', text: 'not done' }
      ] }
    });
  }
  return rows;
}

export function measureTraceCorpus(rows = buildTraceCorpus()) {
  let fp = 0, fn = 0, passExpected = 0, failExpected = 0;
  for (const row of rows) {
    const got = analyzeTrace(row.trace).status;
    if (row.expect === 'pass') {
      passExpected++;
      if (got === 'fail') fp++;
    } else {
      failExpected++;
      if (got !== 'fail') fn++;
    }
  }
  return {
    traces: rows.length,
    passExpected,
    failExpected,
    falsePositives: fp,
    falseNegatives: fn,
    falsePositiveRate: passExpected ? fp / passExpected : 0,
    note: 'Synthetic labelled traces. Heuristic detector, not a proof of task success.'
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const m = measureTraceCorpus();
  console.log(JSON.stringify(m, null, 2));
  if (m.traces !== 200 || m.falseNegatives !== 0 || m.falsePositives !== 0) process.exit(1);
}
