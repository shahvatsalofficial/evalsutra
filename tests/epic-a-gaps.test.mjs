// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { evaluateAssertion, compareReports, unsafeRegex } from '../packages/core/evaluate.mjs';
import { redact } from '../packages/core/security.mjs';
import { toJunit } from '../packages/reporters/index.mjs';
import { evaluateSuite } from '../packages/core/evaluate.mjs';
import { COMMAND_FLAGS } from '../packages/cli/args.mjs';
import { measureTraceCorpus } from '../scripts/trace-corpus.mjs';
import { exportCapsule, verifyCapsule } from '../packages/core/capsule.mjs';

const root = resolve(import.meta.dirname, '..');
const cli = join(root, 'packages/cli/evalsutra.mjs');
const run = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8', cwd: root });
const tmp = () => mkdtempSync(join(tmpdir(), 'esg-'));

test('A1 accepted regex finishes on 100k hostile input under 100 ms', () => {
  assert.equal(unsafeRegex('^v[0-9]+$'), false);
  const t0 = Date.now();
  const r = evaluateAssertion({ type: 'regex', value: '^v[0-9]+$' }, { output: 'v' + '1'.repeat(100000) });
  assert.equal(r.status, 'pass');
  assert.ok(Date.now() - t0 < 100);
});

test('A3 lost-evidence transitions each FAIL by default', () => {
  const mk = status => ({ schemaVersion: 2, scoringVersion: 'scoring-v3', suite: 's', cases: Array.from({ length: 5 }, (_, i) => ({ id: `c${i}`, status, critical: false })) });
  for (const after of ['error', 'inconclusive', 'not_supported', 'skipped']) {
    const cmp = compareReports(mk('pass'), mk(after), { minPairs: 1 });
    assert.equal(cmp.verdict, 'FAIL', after);
    assert.equal(cmp.lostEvidence.length, 5, after);
  }
  const missing = compareReports(mk('pass'), { schemaVersion: 2, scoringVersion: 'scoring-v3', suite: 's', cases: [] }, { minPairs: 1 });
  assert.equal(missing.verdict, 'FAIL');
  assert.equal(missing.lostEvidence.length, 5);
  const relaxed = compareReports(mk('pass'), mk('error'), { minPairs: 1, allowLostEvidence: true });
  assert.notEqual(relaxed.verdict, 'FAIL');
});

test('A4 all fourteen review probes are redacted', () => {
  const probes = [
    'sk_live_' + 'f'.repeat(24),
    'xoxb-' + '1'.repeat(12),
    'AIza' + 'g'.repeat(24),
    ['eyJ', 'hbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9', '.', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', '.', 'signaturexx'].join(''),
    'npm_' + 'h'.repeat(36),
    'hf_' + 'i'.repeat(24),
    ['postgres:', '//user:', 's3cret', '@localhost/db'].join(''),
    'AccountKey=' + 'A'.repeat(24),
    'aws_secret_access_key=' + 'B'.repeat(40),
    '"private_key_id":"' + 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' + '"',
    'SK' + 'a'.repeat(32),
    'SG.' + 'j'.repeat(16) + '.' + 'k'.repeat(16),
    'sk-' + 'c'.repeat(24),
    'AKIA' + 'D'.repeat(16)
  ];
  assert.equal(probes.length, 14);
  for (const p of probes) assert.notEqual(redact(p), p, p);
});

test('A4 CLI canary is absent from reports and capsule', () => {
  const secret = 'sk_live_' + 'Z'.repeat(24);
  const d = tmp();
  const suite = { schemaVersion: 1, name: 'canary-' + secret, cases: [{ id: 'leak', assertions: [{ type: 'contains', value: 'ok' }] }] };
  const obs = { cases: { leak: { sourceType: 'test_fixture', output: 'ok ' + secret } } };
  const sf = join(d, 'suite.json'), of = join(d, 'obs.json'), out = join(d, 'out'), cap = join(d, 'cap');
  writeFileSync(sf, JSON.stringify(suite));
  writeFileSync(of, JSON.stringify(obs));
  const ran = run('run', '--suite', sf, '--observations', of, '--out', out);
  assert.ok([0, 2, 3].includes(ran.status), ran.stderr);
  for (const name of readdirSync(out)) {
    assert.ok(!readFileSync(join(out, name), 'utf8').includes(secret), name);
  }
  assert.equal(run('repro', 'export', '--suite', sf, '--observations', of, '--report', join(out, 'report.json'), '--out', cap).status, 0);
  for (const name of readdirSync(cap)) {
    assert.ok(!readFileSync(join(cap, name), 'utf8').includes(secret), name);
  }
});

test('A5 CLI junk files never crash with an uncaught stack', () => {
  const d = tmp();
  for (let i = 0; i < 40; i++) {
    const f = join(d, `j${i}.json`);
    writeFileSync(f, i % 2 ? 'null' : '{');
    const p = run('validate', '--suite', f);
    assert.ok([1, 4].includes(p.status), p.stderr);
    assert.ok(!/TypeError|ReferenceError/.test(p.stderr));
  }
});

test('A7 corpus of 200 traces publishes false-positive rate', () => {
  const m = measureTraceCorpus();
  assert.equal(m.traces, 200);
  assert.equal(m.falseNegatives, 0);
  assert.equal(m.falsePositives, 0);
});

test('A10 rewritten manifest fails when expect-digest is set', () => {
  const dir = tmp();
  const m = exportCapsule({ outDir: dir, files: { 'a.txt': 'hello' }, meta: {} });
  writeFileSync(join(dir, 'a.txt'), 'changed');
  const man = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  man.files['a.txt'] = '00';
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(man, null, 2) + '\n');
  assert.equal(verifyCapsule(dir, { expectDigest: m.manifestDigest }).ok, false);
});

test('A11 every command help exits 0 and unknown flag exits 1', () => {
  for (const command of Object.keys(COMMAND_FLAGS)) {
    const help = command === 'trace' ? run('trace', '--help') : command === 'repro' ? run('repro', '--help') : run(command, '--help');
    assert.equal(help.status, 0, `${command} --help ${help.stderr}`);
    const bad = command === 'trace' ? run('trace', 'analyze', '--not-a-flag') : command === 'repro' ? run('repro', 'verify', '--not-a-flag') : run(command, '--not-a-flag');
    assert.equal(bad.status, 1, `${command} unknown flag`);
  }
});

function xmlWellFormed(xml) {
  const tags = [];
  const re = /<\/?([A-Za-z_][\w:.-]*)\b[^>]*\/?>/g;
  let m;
  while ((m = re.exec(xml))) {
    const raw = m[0];
    if (raw.startsWith('<?') || raw.startsWith('<!')) continue;
    if (raw.endsWith('/>')) continue;
    if (raw.startsWith('</')) {
      if (tags.pop() !== m[1]) return false;
    } else tags.push(m[1]);
  }
  return tags.length === 0;
}

test('A1 nested-group ReDoS patterns are rejected and finish immediately', () => {
  const patterns = JSON.parse(readFileSync(join(root, 'tests/fixtures/redos-patterns.json'), 'utf8')).patterns;
  for (const p of patterns) {
    assert.equal(unsafeRegex(p), true, p);
    const t0 = Date.now();
    const r = evaluateAssertion({ type: 'regex', value: p }, { output: 'a'.repeat(24) + '!' });
    assert.equal(r.status, 'error');
    assert.ok(Date.now() - t0 < 100, p);
  }
});

test('A2 active waiver does not fail default minPassRate and gate agrees', () => {
  const suite = {
    schemaVersion: 1, name: 'w', gate: { minPassRate: 1, minCoverage: 1 },
    cases: [
      { id: 'ok', assertions: [{ type: 'equals', value: 'ok' }] },
      { id: 'bad', critical: true, assertions: [{ type: 'equals', value: 'ok' }] }
    ],
    waivers: [{ caseId: 'bad', expiresAt: '2099-01-01T00:00:00Z', reason: 'known' }]
  };
  const obs = { schemaVersion: 1, cases: {
    ok: { sourceType: 'test_fixture', output: 'ok' },
    bad: { sourceType: 'test_fixture', output: 'no' }
  } };
  const r = evaluateSuite(suite, obs);
  assert.equal(r.cases.find(c => c.id === 'bad').waiver, 'active');
  assert.equal(r.metrics.passRate, 1);
  assert.equal(r.metrics.criticalFailures, 0);
  assert.equal(r.releaseGate, 'GO_CANDIDATE');
  const d = tmp();
  writeFileSync(join(d, 'suite.json'), JSON.stringify(suite));
  writeFileSync(join(d, 'obs.json'), JSON.stringify(obs));
  const ran = run('run', '--suite', join(d, 'suite.json'), '--observations', join(d, 'obs.json'), '--out', d);
  assert.equal(ran.status, 0);
  const gated = run('gate', '--report', join(d, 'report.json'));
  assert.equal(gated.status, 0);
  assert.match(gated.stdout, /GO_CANDIDATE/);
});

test('A5 malformed trace exits 4', () => {
  const d = tmp();
  const input = join(d, 'trace.json');
  writeFileSync(input, '{"events":"nope"}');
  const r = run('trace', 'analyze', '--input', input);
  assert.equal(r.status, 4);
  assert.match(r.stderr, /trace\.events array is required/);
});

test('A12 JUnit with hostile names is well-formed and carries required fields', () => {
  const r = evaluateSuite({ schemaVersion: 1, name: 's', cases: [{ id: 'ok-case', assertions: [{ type: 'equals', value: 'ok' }] }] }, { cases: { 'ok-case': { sourceType: 'test_fixture', output: 'no' } } });
  r.suite = 'bad\u0001name|<>';
  r.cases[0].id = 'a|b';
  r.cases[0].status = 'fail';
  const xml = toJunit(r);
  assert.equal(xmlWellFormed(xml), true);
  assert.match(xml, /<testsuite\b[^>]*\btests="/);
  assert.match(xml, /\bfailures="/);
  assert.match(xml, /\btime="/);
  assert.match(xml, /<testcase\b[^>]*\bname="/);
  assert.ok(!xml.includes('\u0001'));
});
