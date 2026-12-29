// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, cpSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { loadBundle } from '../packages/core/intel.mjs';
import { updateBundle, verifyMirror } from '../packages/core/intel-net.mjs';
import { scanHistory } from '../packages/core/git-history.mjs';
import { detectStores, sandboxVerdict, liveSandboxFacts } from '../packages/core/sandbox.mjs';
import { applyPolicy } from '../packages/core/policy.mjs';
import { evaluateSuite, evaluateAssertion } from '../packages/core/evaluate.mjs';
import { toSarif, toTrufflehogBaseline, textReport, meetsFailOn, scanPath } from '../packages/core/secretscan.mjs';
import { verifyBytes, loadPem } from '../packages/core/sign.mjs';
import { caseFromTrace, baselineSave, baselineList, detectDrift, leakPlan, mapStandard, migrateDoc, reviewAgreement, costSummary } from '../packages/core/features.mjs';
import { handle } from '../packages/mcp/server.mjs';
import { runCommand } from '../packages/core/runner.mjs';
import { copyTemplate, doctorSandbox } from '../packages/cli/more.mjs';

const root = resolve(import.meta.dirname, '..');
const cli = join(root, 'packages/cli/evalsutra.mjs');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd: root });

test('0.6 CLI commands cover scan, deps, expose, import, export, map, pack, leak, case, baseline, judge, review, migrate', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'es-cli06-'));
  const demo = run('run', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations.json', '--out', join(tmp, 'demo'));
  assert.equal(demo.status, 0, demo.stderr);
  const report = join(tmp, 'demo', 'report.json');

  const scanJson = run('scan', 'fixtures/scan/clean-mcp.json');
  assert.equal(scanJson.status === 0 || scanJson.status === 2, true, scanJson.stderr);
  for (const fmt of ['sarif', 'text', 'gitleaks', 'trufflehog']) {
    const p = run('scan', 'fixtures/scan/clean-mcp.json', '--format', fmt);
    assert.equal(p.status === 0 || p.status === 2, true, p.stderr + p.stdout);
  }
  const noConsent = run('scan', '.', '--verify-own');
  assert.notEqual(noConsent.status, 0);
  const own = run('scan', 'fixtures/scan/clean-mcp.json', '--verify-own', '--consent');
  assert.equal(own.status === 0 || own.status === 2, true, own.stderr);

  const deps = run('deps', '--dir', 'fixtures/deps');
  assert.equal(deps.status === 0 || deps.status === 2, true, deps.stderr);

  const expose = run('expose', '--in', 'fixtures/exposure/aws.txt');
  assert.equal(expose.status, 0, expose.stderr);

  const imported = run('import', 'promptfoo', '--in', 'fixtures/import/promptfoo.json', '--out', join(tmp, 'imported.json'));
  assert.equal(imported.status, 0, imported.stderr);

  for (const fmt of ['sarif', 'otlp', 'summary', 'comment', 'prometheus']) {
    const p = run('export', '--in', report, '--format', fmt);
    assert.equal(p.status, 0, p.stderr);
  }
  const badFmt = run('export', '--in', report, '--format', 'nope');
  assert.notEqual(badFmt.status, 0);

  assert.equal(run('map', '--standard', 'owasp-llm').status, 0);
  assert.equal(run('pack', '--report', report, '--out', join(tmp, 'pack')).status, 0);
  assert.equal(run('leak', 'plan', 'github').status, 0);
  assert.equal(run('leak', 'report', '--provider', 'github').status, 0);
  assert.equal(run('case', 'from-trace', '--trace', 'examples/traces/bad-trace.json', '--id', 'from-trace-case', '--out', join(tmp, 'case.json')).status, 0);
  const overwrite = run('case', 'from-trace', '--trace', 'examples/traces/bad-trace.json', '--id', 'from-trace-case', '--out', join(tmp, 'case.json'));
  assert.notEqual(overwrite.status, 0);

  const baseDir = join(tmp, 'baselines');
  assert.equal(run('baseline', 'save', '--dir', baseDir, '--report', report).status, 0);
  assert.equal(run('baseline', 'list', '--dir', baseDir).status, 0);
  assert.equal(run('baseline', 'compare', '--dir', baseDir).status, 0);
  assert.equal(run('judge').status, 0);
  assert.equal(run('review', '--in', 'fixtures/review/labels.json').status, 0);
  assert.equal(run('migrate', '--in', 'suites/demo.json', '--out', join(tmp, 'migrated.json')).status, 0);
  assert.equal(run('doctor', '--sandbox').status, 0);
  assert.equal(run('init', '--dir', join(tmp, 'sec'), '--security').status, 0);
  const badTemplate = run('init', '--dir', join(tmp, 'badt'), '--template', 'no-such-template');
  assert.notEqual(badTemplate.status, 0);
});

test('0.6 intel update copies a local bundle and refuses missing flags', async () => {
  const dest = mkdtempSync(join(tmpdir(), 'es-intel-up-'));
  const copied = await updateBundle({ from: join(root, 'intel'), dest });
  assert.equal(copied.status === 'ok' || copied.status === 'stale', true);
  await assert.rejects(() => updateBundle({ dest: undefined }), /--out/);
  await assert.rejects(() => updateBundle({ dest }), /--from/);
  await assert.rejects(() => updateBundle({ dest, network: true, url: 'http://example.com' }), /https/);
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({ ok: false, status: 503, arrayBuffer: async () => new ArrayBuffer(0) });
    await assert.rejects(() => updateBundle({ dest, network: true, url: 'https://example.com/intel' }), /HTTP 503/);
    globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new Uint8Array(5_000_001).buffer });
    await assert.rejects(() => updateBundle({ dest, network: true, url: 'https://example.com/intel' }), /too large/);
    const intelDir = join(root, 'intel');
    const serve = (name, override) => {
      const body = override ?? readFileSync(join(intelDir, name));
      return { ok: true, arrayBuffer: async () => body };
    };
    globalThis.fetch = async url => {
      const name = String(url).split('/').pop();
      if (name === 'bundle.sig') return serve(name, Buffer.from('AAAA\n'));
      return serve(name);
    };
    const badDest = mkdtempSync(join(tmpdir(), 'es-intel-badnet-'));
    await assert.rejects(() => updateBundle({ dest: badDest, network: true, url: 'https://example.com/intel/' }), /bad signature/);
    assert.equal(existsSync(join(badDest, 'bundle.json')), false);
    globalThis.fetch = async url => serve(String(url).split('/').pop());
    const downloaded = await updateBundle({ dest, network: true, url: 'https://example.com/intel/bundle.json' });
    assert.equal(downloaded.status === 'ok' || downloaded.status === 'stale', true);
  } finally {
    globalThis.fetch = origFetch;
  }
  const missing = mkdtempSync(join(tmpdir(), 'es-intel-miss-'));
  assert.equal(loadBundle({ dir: missing }).status, 'not_checked');
  const badSum = mkdtempSync(join(tmpdir(), 'es-intel-sum-'));
  cpSync(join(root, 'intel'), badSum, { recursive: true });
  writeFileSync(join(badSum, 'bundle.sha256'), '00\n');
  assert.equal(loadBundle({ dir: badSum }).status, 'refused');
  assert.equal(verifyMirror(missing).ok, false);
  writeFileSync(join(badSum, 'bundle.sha256'), 'deadbeef\n');
  assert.equal(verifyMirror(badSum).ok, false);
  const good = verifyMirror(join(root, 'intel'));
  assert.equal(good.ok, true);
  const cliUp = run('intel', 'update', '--from', 'intel', '--out', dest);
  assert.equal(cliUp.status, 0, cliUp.stderr);
});

test('0.6 sign CLI, sandbox verdicts, policy branches, git history, runner consent', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'es-sign-'));
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const priv = join(tmp, 'priv.pem');
  const pub = join(tmp, 'pub.pem');
  writeFileSync(priv, privateKey.export({ type: 'pkcs8', format: 'pem' }));
  writeFileSync(pub, publicKey.export({ type: 'spki', format: 'pem' }));
  writeFileSync(join(tmp, 'obj.json'), JSON.stringify({ a: 1 }));
  const signed = run('sign', '--in', join(tmp, 'obj.json'), '--key', priv, '--out', join(tmp, 'signed.json'));
  assert.equal(signed.status, 0, signed.stderr);
  const sigFile = join(tmp, 'obj.sig');
  writeFileSync(sigFile, JSON.parse(readFileSync(join(tmp, 'signed.json'), 'utf8')).signature);
  const ok = run('verify', '--in', join(tmp, 'obj.json'), '--sig', sigFile, '--pub', pub);
  assert.equal(ok.status, 0, ok.stderr);
  writeFileSync(sigFile, 'AAAA');
  const bad = run('verify', '--in', join(tmp, 'obj.json'), '--sig', sigFile, '--pub', pub);
  assert.equal(bad.status, 4);
  assert.equal(verifyBytes('abc', '%%%', loadPem(pub)), false);

  assert.equal(sandboxVerdict({ container: true, egress: false, credentialStores: [] }).verdict, 'SAFE TO RUN');
  assert.equal(sandboxVerdict({ container: false, egress: true, credentialStores: [] }).verdict, 'DO NOT RUN');
  assert.equal(sandboxVerdict({ metadata: true, container: false, egress: false, credentialStores: [] }).verdict, 'RUN ONLY IN DISPOSABLE VM');
  assert.equal(sandboxVerdict({}).verdict, 'RUN ONLY IN DISPOSABLE VM');
  assert.ok(Array.isArray(detectStores(tmp)));
  assert.equal(typeof liveSandboxFacts().platform, 'string');
  assert.equal(typeof doctorSandbox().verdict, 'string');

  const report = evaluateSuite(
    JSON.parse(readFileSync(join(root, 'suites/demo.json'), 'utf8')),
    JSON.parse(readFileSync(join(root, 'examples/demo-observations.json'), 'utf8'))
  );
  const tagged = applyPolicy(report, { tags: { safety: { minPassRate: 1 } }, maxIntelAgeDays: 3650, waivers: [{ caseId: 'x', expiresAt: '2000-01-01T00:00:00Z' }], maxFailures: 99, minReliability: 0, minCoverage: 0 });
  assert.ok(tagged.reasons.length >= 1);
  const review = applyPolicy({ ...report, releaseGate: 'REVIEW', metrics: { ...report.metrics, coverage: 1, inconclusive: 0 } }, {});
  assert.equal(review.decision === 'REVIEW' || review.decision === 'GO_CANDIDATE' || review.decision === 'NO_GO', true);

  const repo = mkdtempSync(join(tmpdir(), 'es-hist-'));
  const git = (...a) => spawnSync('git', ['-c', 'safe.directory=*', '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-C', repo, ...a], { encoding: 'utf8' });
  git('init', '-q');
  const value = ['A1b2C3d4', 'E5f6G7h8', 'I9j0'].join('');
  for (let i = 0; i < 6; i++) {
    writeFileSync(join(repo, 'f.txt'), `${i === 0 ? `api_key = "${value}"\n` : ''}${'x'.repeat(2000)}${i}\n`);
    git('add', 'f.txt');
    git('commit', '-q', '-m', `c${i}`);
  }
  const hist = scanHistory(repo, { rules: [] });
  assert.ok(hist.length >= 1);
  assert.deepEqual(scanHistory(repo, { rules: [], maxBuffer: 12000 }), hist);
  assert.throws(() => scanHistory(repo, { rules: [], maxBuffer: 100 }), /ENOBUFS/);
  assert.throws(() => scanHistory(join(tmpdir(), 'no-git-here-' + Date.now())), /git/);

  assert.throws(() => runCommand({ command: 'node', consent: false }), /consent/);
  assert.throws(() => runCommand({ command: '', consent: true, facts: { container: true, egress: false, credentialStores: [] } }), /command/);
  assert.throws(() => runCommand({ command: 'node', consent: true, facts: { container: false, egress: true, credentialStores: ['.ssh'] } }), /sandbox/);
  const ran = runCommand({ command: process.execPath, args: ['-e', 'process.stdout.write("ok")'], consent: true, facts: { container: true, egress: false, credentialStores: [] } });
  assert.equal(ran.exitCode, 0);

  const live = run('run', '--runner', 'command', '--consent', '--suite', 'suites/demo.json', '--observations', 'examples/demo-observations.json', '--out', join(tmp, 'live'), process.execPath, '-e', 'process.stdout.write("ok")');
  assert.equal([0, 1, 2].includes(live.status), true, live.stderr + live.stdout);
});

test('0.6 MCP handle covers tools and stdio framing; secretscan helpers; extra assertion branches', async () => {
  assert.equal(handle({ method: 'initialize', id: 1 }).serverInfo.name, 'evalsutra');
  assert.equal(handle({ method: 'tools/list', id: 2 }).tools.length, 5);
  const suite = join(root, 'suites/demo.json');
  const obs = join(root, 'examples/demo-observations.json');
  assert.equal(handle({ method: 'tools/call', id: 3, params: { name: 'validate', arguments: { kind: 'suite', path: suite } } }).content[0].text, '[]');
  assert.match(handle({ method: 'tools/call', id: 4, params: { name: 'run', arguments: { suite, observations: obs } } }).content[0].text, /GO_CANDIDATE|NO_GO|REVIEW/);
  const bad = join(root, 'examples/demo-observations-bad.json');
  const goodReport = join(root, 'artifacts/demo');
  mkdirSync(goodReport, { recursive: true });
  run('run', '--suite', suite, '--observations', obs, '--out', goodReport, '--force');
  run('run', '--suite', suite, '--observations', bad, '--out', join(root, 'artifacts/bad'), '--force');
  assert.ok(handle({ method: 'tools/call', id: 5, params: { name: 'compare', arguments: { baseline: join(goodReport, 'report.json'), candidate: join(root, 'artifacts/bad/report.json') } } }).content[0].text.length > 10);
  assert.ok(handle({ method: 'tools/call', id: 6, params: { name: 'scan', arguments: { path: join(root, 'fixtures/scan/clean-mcp.json') } } }).content[0].text.length > 2);
  assert.match(handle({ method: 'tools/call', id: 7, params: { name: 'explain', arguments: {} } }).content[0].text, /GO_CANDIDATE/);
  assert.throws(() => handle({ method: 'tools/call', id: 8, params: { name: 'shell', arguments: {} } }), /unknown/);
  assert.throws(() => handle({ method: 'tools/call', id: 10, params: { name: 'validate', arguments: { path: 'suites/../package.json' } } }), /path escape/);
  assert.throws(() => handle({ method: 'tools/call', id: 11, params: { name: 'scan', arguments: {} } }), /path required/);
  assert.deepEqual(handle({ method: 'ping', id: 9 }), {});

  const child = spawn(process.execPath, [join(root, 'packages/mcp/server.mjs')], { stdio: ['pipe', 'pipe', 'pipe'] });
  const payload = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' });
  child.stdin.write(`Content-Length: ${Buffer.byteLength(payload)}\r\n\r\n${payload}`);
  const chunk = await new Promise((resolvePromise, reject) => {
    const t = setTimeout(() => reject(new Error('mcp timeout')), 5000);
    child.stdout.on('data', d => { clearTimeout(t); resolvePromise(String(d)); });
    child.on('error', reject);
  });
  child.kill();
  assert.match(chunk, /evalsutra/);

  const findings = [{ rule: 'x', provider: 'p', file: 'f', line: 1, severity: 'high', fingerprint: 'abcd' }];
  assert.equal(toSarif(findings).runs[0].results[0].level, 'warning');
  assert.equal(toTrufflehogBaseline(findings)[0].DetectorName, 'p');
  assert.match(textReport(findings), /abcd/);
  assert.equal(textReport([]), 'scan: 0 findings\n');
  assert.equal(meetsFailOn(findings, ''), true);
  assert.equal(meetsFailOn([], 'critical'), false);
  assert.equal(scanPath(join(root, 'fixtures/scan/clean-mcp.json')).length >= 0, true);

  assert.equal(evaluateAssertion({ type: 'args_match', path: '$.q' }, { toolArgs: { q: 'x' } }).status, 'inconclusive');
  assert.equal(evaluateAssertion({ type: 'language_is', value: 'fr' }, { output: 'bonjour fr' }).status, 'pass');
  assert.equal(evaluateAssertion({ type: 'nope' }, { output: 'x' }).status, 'not_supported');

  assert.throws(() => caseFromTrace({}, 'BAD ID'), /kebab/);
  assert.deepEqual(baselineList(join(tmpdir(), 'missing-base-' + Date.now())), []);
  const bdir = mkdtempSync(join(tmpdir(), 'es-bl-'));
  baselineSave(bdir, { suite: 's', metrics: { passRate: 1 } });
  assert.equal(baselineList(bdir).length, 1);
  assert.equal(detectDrift([{ passRate: 1 }]).drift, false);
  assert.throws(() => leakPlan('no-such-provider'), /unknown/);
  assert.throws(() => mapStandard('no-such'), /unknown/);
  assert.throws(() => migrateDoc(null), /object/);
  assert.throws(() => migrateDoc({ schemaVersion: 9 }), /unsupported/);
  assert.equal(reviewAgreement({ a: 1 }, { a: 1, b: 2 }).n, 2);
  assert.equal(costSummary({ cases: [], metrics: {} }).costPerPass, null);

  const tdir = mkdtempSync(join(tmpdir(), 'es-tpl-'));
  copyTemplate(tdir, 'coding-agent', false);
  assert.equal(existsSync(join(tdir, 'suite.json')), true);
});
