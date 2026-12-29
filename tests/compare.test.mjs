// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, runScript, withCopy } from './helpers/copy-repo.mjs';
import { fromRegistry, normaliseLicense, registryUrl, refreshTool } from '../scripts/compare-facts.mjs';
import { sizeText, renderCompareCsv, syncCompare } from '../scripts/build-compare.mjs';
import { refreshCompare } from '../scripts/refresh-data.mjs';

const PATHS = ['data/compare.json', 'data/compare.csv', 'benchmarks/results.json', 'scripts/compare-facts.mjs', 'README.md', 'documents/evalsutra/18-compare.md', 'documents/evalsutra/html/18-compare.html', 'documents/evalsutra/html/assets/compare.json', 'documents/evalsutra/html/assets/compare.csv', '.github/workflows/refresh-data.yml'];
const data = () => JSON.parse(readFileSync(join(ROOT, 'data/compare.json'), 'utf8'));
const bench = { correct: 9, cases: 10, date: '2026-01-01' };

test('OSC-157 compare check passes clean and fails on planted faults', () => {
  const clean = runScript('scripts/check-compare.mjs');
  assert.equal(clean.status, 0, clean.stderr);
  withCopy(PATHS, ({ dir, edit, editJson }) => {
    assert.equal(runScript('scripts/check-compare.mjs', [], dir).status, 0);
    const old = runScript('scripts/check-compare.mjs', ['--now', '2030-01-01'], dir);
    assert.equal(old.status, 1);
    assert.match(old.stderr, /days old \(limit 120\)/);
    edit('documents/evalsutra/18-compare.md', t => `${t}| MadeUp | 99 |\n`);
    editJson('data/compare.json', d => { d.tools[1].facts.features.value = ['ci']; });
    const bad = runScript('scripts/check-compare.mjs', [], dir);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /claim for MadeUp has no key/);
    assert.match(bad.stderr, /no row where the rival wins/);
    assert.match(bad.stderr, /stale /);
  });
  withCopy(PATHS, ({ dir, editJson }) => {
    editJson('data/compare.json', d => { delete d.tools[0].facts.os; d.tools[1].facts.license.source = ''; d.tools[1].facts.offline.date = 'soon'; delete d.tools[2].chooseIf; });
    const bad = runScript('scripts/check-compare.mjs', [], dir);
    assert.equal(bad.status, 1);
    for (const want of [/missing fact os/, /missing source/, /bad date/, /missing choose them if/]) assert.match(bad.stderr, want);
  });
  withCopy([], ({ dir }) => assert.equal(runScript('scripts/check-compare.mjs', [], dir).status, 1));
});

test('OSC-157 registry facts and refresh are deterministic with fixtures', async () => {
  const npm = { 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': { license: 'MIT', dist: { unpackedSize: 2500000 } } }, time: { '1.0.0': '2026-02-03T00:00:00Z' } };
  const pypi = { info: { version: '2.0', license: 'Apache License\nlong', classifiers: ['Operating System :: POSIX :: Linux'] }, urls: [{ packagetype: 'bdist_wheel', size: 5000, upload_time: '2026-03-04T00:00:00' }] };
  assert.deepEqual(fromRegistry({ type: 'npm', name: 'x' }, npm), { version: '1.0.0', license: 'MIT', installSize: 2500000, lastRelease: '2026-02-03', os: 'Windows, macOS, Linux (Node.js)' });
  assert.deepEqual(fromRegistry({ type: 'pypi', name: 'y' }, pypi), { version: '2.0', license: 'Apache-2.0', installSize: 5000, lastRelease: '2026-03-04', os: 'POSIX' });
  assert.throws(() => fromRegistry({ type: 'npm', name: 'x' }, {}), /no latest/);
  assert.throws(() => fromRegistry({ type: 'pypi', name: 'y' }, {}), /no release/);
  assert.throws(() => registryUrl({ type: 'gem' }), /unknown registry/);
  assert.equal(normaliseLicense(''), 'not stated');
  assert.equal(normaliseLicense('BSD-3-Clause'), 'BSD');
  assert.equal(sizeText(null), 'not stated');
  assert.equal(sizeText(5000), '5 KB');

  const d = data();
  const next = await refreshCompare(d, {
    date: '2027-01-01', bench,
    getJson: async url => { if (url.includes('promptfoo')) throw new Error('down'); if (url.includes('deepeval')) return {}; return url.includes('npmjs') ? npm : pypi; },
    reachable: async url => !url.includes('langfuse')
  });
  const by = id => next.tools.find(t => t.id === id);
  assert.equal(next.updated, '2027-01-01');
  assert.equal(by('evalsutra').facts.benchmark.value, '9 of 10 known-answer cases correct');
  assert.equal(by('evalsutra').facts.license.value, 'MIT');
  assert.equal(by('promptfoo').facts.license.date, d.tools.find(t => t.id === 'promptfoo').facts.license.date);
  assert.equal(by('deepeval').facts.offline.date, '2027-01-01');
  assert.notEqual(by('langfuse').facts.offline.date, '2027-01-01');
  assert.equal(refreshTool(d.tools[1], { bench, date: '2027-01-01' }).facts.benchmark.value, 'not measured');

  const csv = renderCompareCsv(syncCompare({ ...d, tools: [{ ...d.tools[0], facts: { ...d.tools[0].facts, os: { value: '=cmd, "x"', source: 's', date: 'd' } } }] }, bench));
  assert.match(csv, /"'=cmd, ""x"""/);
});
