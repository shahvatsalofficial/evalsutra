// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atomicWrite } from '../packages/core/atomic.mjs';
import { explainReport } from '../packages/core/explain.mjs';
import { scanOffline, egressStatement } from '../packages/core/offline.mjs';
import { evaluateSuite, reportDigestPayload, verifyReport } from '../packages/core/evaluate.mjs';
import { digest } from '../packages/core/security.mjs';
import { supportBundle, verifyInstall, completionScript, docsText } from '../packages/cli/leftover.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(root, 'packages/cli/evalsutra.mjs');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd: root });

test('F4 atomicWrite refuses silent overwrite and leaves no partial file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'es-atomic-'));
  const file = join(dir, 'report.json');
  atomicWrite(file, '{"ok":true}\n');
  assert.equal(readFileSync(file, 'utf8'), '{"ok":true}\n');
  assert.throws(() => atomicWrite(file, '{"ok":false}\n'), /Refusing to overwrite/);
  assert.equal(readFileSync(file, 'utf8'), '{"ok":true}\n');
  atomicWrite(file, '{"ok":false}\n', { force: true });
  assert.equal(readFileSync(file, 'utf8'), '{"ok":false}\n');
});

test('F4 run refuses to replace an existing report unless --force', () => {
  const dir = mkdtempSync(join(tmpdir(), 'es-run-'));
  const out = join(dir, 'out');
  const first = run('run', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations.json', '--out', out);
  assert.equal(first.status, 0, first.stderr);
  const second = run('run', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations.json', '--out', out);
  assert.equal(second.status, 1);
  assert.match(second.stderr, /Refusing to overwrite/);
  const forced = run('run', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations.json', '--out', out, '--force');
  assert.equal(forced.status, 0, forced.stderr);
});

test('F1 offline scan finds no banned default imports and planted fetch fails', () => {
  assert.deepEqual(scanOffline(root), []);
  assert.match(egressStatement(), /network: none \(core\)/);
  const planted = spawnSync(process.execPath, [join(root, 'scripts/check-offline.mjs')], { encoding: 'utf8' });
  assert.equal(planted.status, 0, planted.stderr);
  const fake = mkdtempSync(join(tmpdir(), 'es-off-'));
  mkdirSync(join(fake, 'packages'));
  writeFileSync(join(fake, 'packages', 'evil.mjs'), 'fetch("https://example.invalid")\n');
  assert.ok(scanOffline(fake).some(h => h.includes('fetch(')));
});

test('F7 explain prints gate, reason, and next step', () => {
  const dir = mkdtempSync(join(tmpdir(), 'es-explain-'));
  const out = join(dir, 'out');
  assert.equal(run('run', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations-bad.json', '--out', out).status, 2);
  const explained = run('explain', '--in', join(out, 'report.json'));
  assert.equal(explained.status, 0, explained.stderr);
  assert.match(explained.stdout, /NO_GO/);
  assert.match(explained.stdout, /Do not ship/);
  const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
  const plain = explainReport(report);
  assert.equal(plain.gate, 'NO_GO');
});

test('F8 environment block is outside the digest so two machines can match', () => {
  const suite = JSON.parse(readFileSync(join(root, 'suites/demo.json'), 'utf8'));
  const obs = JSON.parse(readFileSync(join(root, 'examples/demo-observations.json'), 'utf8'));
  const a = evaluateSuite(suite, obs, { tool: 'evalsutra@test' }, { now: 1, environment: { node: 'v22.0.0', platform: 'linux' } });
  const b = evaluateSuite(suite, obs, { tool: 'evalsutra@test' }, { now: 1, environment: { node: 'v24.0.0', platform: 'win32' } });
  a.reportDigest = digest(reportDigestPayload(a));
  b.reportDigest = digest(reportDigestPayload(b));
  assert.equal(a.reportDigest, b.reportDigest);
  assert.notEqual(a.environment.node, b.environment.node);
  assert.equal(verifyReport(a).ok, true);
  const { environment: _ea, ...restA } = a;
  const { environment: _eb, ...restB } = b;
  assert.deepEqual(restA, restB);
});

test('F9 docs, completion, and help list the new commands', () => {
  const docs = run('docs');
  assert.equal(docs.status, 0, docs.stderr);
  assert.match(docs.stdout, /What is EvalSutra/);
  assert.match(docsText(), /offline FAQ/);
  const bash = run('completion', '--shell', 'bash');
  assert.equal(bash.status, 0, bash.stderr);
  assert.match(bash.stdout, /complete -W/);
  assert.match(completionScript('powershell'), /Register-ArgumentCompleter/);
  const help = run('--help');
  assert.match(help.stdout, /support-bundle/);
  assert.match(help.stdout, /verify-install/);
});

test('F10 support-bundle redacts a planted key', () => {
  const dir = mkdtempSync(join(tmpdir(), 'es-bundle-'));
  const input = join(dir, 'trace.json');
  writeFileSync(input, JSON.stringify({ token: 'ghp_' + 'A'.repeat(36) }));
  const result = supportBundle({ input, outDir: join(dir, 'out'), force: false });
  const body = readFileSync(result.out, 'utf8');
  assert.equal(body.includes('ghp_'), false);
  assert.match(body, /REDACTED/);
});

test('F2 verify-install in a source checkout has no manifest and does not claim success', () => {
  const result = verifyInstall({ dir: root });
  assert.equal(result.ok, false);
  assert.equal(result.mode, 'no-manifest');
  assert.equal(run('verify-install').status, 1);
});

test('F14 a 0.6-shaped report without environment still verifies', () => {
  const suite = JSON.parse(readFileSync(join(root, 'suites/demo.json'), 'utf8'));
  const obs = JSON.parse(readFileSync(join(root, 'examples/demo-observations.json'), 'utf8'));
  const report = evaluateSuite(suite, obs, { tool: 'evalsutra@0.6.0', node: 'v22.0.0', platform: 'linux' }, { now: 1 });
  report.reportDigest = digest(reportDigestPayload(report));
  delete report.environment;
  assert.equal(verifyReport(report).ok, true);
});

test('F5 hostile CLI inputs exit 0-4 and print no stack', () => {
  const dir = mkdtempSync(join(tmpdir(), 'es-hostile-'));
  const bad = join(dir, 'bad.json');
  writeFileSync(bad, '{');
  for (let i = 0; i < 40; i++) {
    const p = run('validate', '--suite', bad);
    assert.ok([0, 1, 2, 3, 4].includes(p.status), `status ${p.status}`);
    assert.equal(/^\s*at\s/m.test(p.stderr), false);
  }
});

test('E4 faq.json has 25 items and check-faq passes after docs exist', () => {
  const faq = JSON.parse(readFileSync(join(root, 'docs/faq.json'), 'utf8'));
  assert.ok(faq.items.length >= 25);
  assert.ok(existsSync(join(root, 'docs/faq.json')));
  const sync = spawnSync(process.execPath, [join(root, 'scripts/check-faq.mjs')], { encoding: 'utf8' });
  assert.equal(sync.status, 0, sync.stderr);
});

test('F9 help lists every command flag key', async () => {
  const { COMMAND_FLAGS } = await import('../packages/cli/args.mjs');
  const help = run('--help').stdout;
  for (const name of Object.keys(COMMAND_FLAGS)) assert.match(help, new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('F6 golden benchmark matches the known-answer table', () => {
  const g = spawnSync(process.execPath, [join(root, 'scripts/golden-benchmark.mjs')], { encoding: 'utf8' });
  assert.equal(g.status, 0, g.stderr);
  assert.match(g.stdout, /golden ok/);
});

test('F14 fixture report from 0.6 still verifies', () => {
  const v = run('verify-report', '--in', join(root, 'fixtures/reports/0.6.0-demo.json'));
  assert.equal(v.status, 0, v.stderr);
});

test('F12 security glance page names proof links', () => {
  const body = readFileSync(join(root, 'documents/evalsutra/19-security-glance.md'), 'utf8');
  assert.match(body, /Security at a glance/);
  assert.match(body, /Gold is not claimed/);
  assert.match(body, /Not registered/);
  assert.match(body, /3 days/);
  assert.match(body, /14 days/);
});

test('F3 threat model page names controls and tests', () => {
  const body = readFileSync(join(root, 'documents/evalsutra/16-threat-model.md'), 'utf8');
  assert.match(body, /offline-check/);
  assert.match(body, /support-bundle/);
  assert.match(readFileSync(join(root, 'SECURITY.md'), 'utf8'), /16-threat-model/);
});
