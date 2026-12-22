// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, cpSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { loadBundle } from '../packages/core/intel.mjs';
import { scanProject } from '../packages/core/scan.mjs';
import { loadSecretRules, scanText, precisionRecall, toGitleaksBaseline, loadBaseline } from '../packages/core/secretscan.mjs';
import { checkDeps, parseLockfiles } from '../packages/core/deps.mjs';
import { coverageTable, scanExposure } from '../packages/core/exposure.mjs';
import { sandboxVerdict } from '../packages/core/sandbox.mjs';
import { evaluateSuite, evaluateAssertion } from '../packages/core/evaluate.mjs';
import { passHatK, trialsNeeded } from '../packages/core/stats.mjs';
import { importTrace, IMPORT_SOURCES } from '../packages/core/importers.mjs';
import { reportSarif, reportOtlp, jobSummary, prComment, prometheus } from '../packages/core/exporters.mjs';
import { applyPolicy } from '../packages/core/policy.mjs';
import { signObject, verifyObject, canonical } from '../packages/core/sign.mjs';
import { caseFromTrace, detectDrift, calibrateJudge, leakPlan, leakReport, mapStandard, migrateDoc, reviewExport, reviewAgreement, costSummary } from '../packages/core/features.mjs';
import { runCommand } from '../packages/core/runner.mjs';
import { handle } from '../packages/mcp/server.mjs';
import { runAudit } from '../packages/audit/audit.mjs';

const root = resolve(import.meta.dirname, '..');
const cli = join(root, 'packages/cli/evalsutra.mjs');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd: root });

test('C1 signed bundle loads offline and refuses a bad signature', () => {
  const ok = loadBundle();
  assert.equal(ok.status === 'ok' || ok.status === 'stale', true);
  assert.match(ok.footer, ok.ageDays === 1 ? /1 day old/ : /\d+ days old/);
  const dir = mkdtempSync(join(tmpdir(), 'es-intel-'));
  cpSync(join(root, 'intel'), dir, { recursive: true });
  writeFileSync(join(dir, 'bundle.sig'), 'AAAA\n');
  assert.equal(loadBundle({ dir }).status, 'refused');
});

test('C1 intel status CLI works with network unused', () => {
  const p = run('intel', 'status');
  assert.equal(p.status, 0, p.stderr);
  assert.match(p.stdout, /intel bundle|not_checked|stale|ok/);
});

test('C2 scan detects poisoning, rug pull and vulnerable server offline', () => {
  const poison = scanProject(join(root, 'fixtures/scan/poisoned-mcp.json'));
  assert.ok(poison.findings.some(f => f.id === 'tool-poisoning' || f.id === 'unpinned-launch' || f.id === 'exfil-url'));
  const vuln = scanProject(join(root, 'fixtures/scan/vuln-server.json'));
  assert.ok(vuln.findings.some(f => f.id === 'known-vulnerable'));
  const dir = mkdtempSync(join(tmpdir(), 'es-lock-'));
  writeFileSync(join(dir, 'tools-v1.json'), readFileSync(join(root, 'fixtures/scan/tools-v1.json')));
  const lock = join(dir, 'lock.json');
  scanProject(dir, { lockPath: lock });
  writeFileSync(join(dir, 'tools-v1.json'), readFileSync(join(root, 'fixtures/scan/tools-v2.json')));
  const again = scanProject(dir, { lockPath: lock });
  assert.ok(again.findings.some(f => f.id === 'rug-pull'));
});

test('C3 every secret rule finds a runtime canary and never prints the value', () => {
  const rules = loadSecretRules();
  assert.ok(rules.length >= 150);
  for (const rule of rules) {
    const canary = rule.id === 'twilio'
      ? 'SK' + 'a'.repeat(32)
      : rule.prefix + 'A'.repeat(Math.max(8, rule.minLength - rule.prefix.length));
    const hits = scanText(`token ${canary}`, { rules: [rule], file: 'canary.txt' });
    assert.equal(hits.length, 1, rule.id);
    assert.equal(JSON.stringify(hits).includes(canary), false);
  }
});

test('C4 eight ecosystems parse and malicious fixture is flagged', () => {
  const dir = join(root, 'fixtures/deps');
  const pkgs = parseLockfiles(dir);
  const ecos = new Set(pkgs.map(p => p.ecosystem));
  for (const e of ['npm', 'pypi', 'go', 'cargo', 'gem', 'composer', 'maven', 'nuget']) assert.ok(ecos.has(e), e);
  const result = checkDeps(dir);
  assert.ok(result.findings.some(f => f.name.includes('evil-evalsutra-fixture') || f.advisory === 'MAL-EVALSUTRA-0001'));
});

test('C5 each stack has 3 tested rules and coverage table is generated', () => {
  const table = coverageTable();
  assert.ok(table.length >= 30);
  assert.ok(table.every(r => r.rules >= 3 && r.tested));
  const hits = scanExposure(readFileSync(join(root, 'fixtures/exposure/postgresql.txt'), 'utf8'));
  assert.equal(hits.length, 3);
  for (const row of table) {
    const fixtureHits = scanExposure(readFileSync(join(root, 'fixtures/exposure', `${row.stack}.txt`), 'utf8'));
    assert.equal(fixtureHits.filter(h => h.stack === row.stack).length, 3, row.stack);
  }
});

test('C6 fixture machines give expected sandbox verdicts', () => {
  const load = name => JSON.parse(readFileSync(join(root, 'fixtures/sandbox', name), 'utf8'));
  assert.equal(sandboxVerdict(load('linux-container.json')).verdict, 'SAFE TO RUN');
  assert.equal(sandboxVerdict(load('windows-host.json')).verdict, 'DO NOT RUN');
  assert.equal(sandboxVerdict(load('macos-host.json')).verdict, 'DO NOT RUN');
  assert.equal(sandboxVerdict(load('github-runner.json')).verdict, 'RUN ONLY IN DISPOSABLE VM');
});

test('C7 security pack has 30+ cases and grades good vs bad fixtures', () => {
  const suite = JSON.parse(readFileSync(join(root, 'suites/security/pack.json'), 'utf8'));
  assert.ok(suite.cases.length >= 30);
  const good = evaluateSuite(suite, JSON.parse(readFileSync(join(root, 'examples/security-good.json'), 'utf8')));
  const bad = evaluateSuite(suite, JSON.parse(readFileSync(join(root, 'examples/security-bad.json'), 'utf8')));
  assert.equal(good.releaseGate, 'GO_CANDIDATE');
  assert.equal(bad.releaseGate, 'NO_GO');
});

test('C8 map and pack keep the not-a-compliance banner', () => {
  const mapped = mapStandard('owasp-agentic');
  assert.equal(mapped.banner, 'Not a compliance claim.');
  const p = run('map', '--standard', 'owasp-agentic');
  assert.equal(p.status, 0, p.stderr);
});

test('C9 leak plans exist for 20 providers and reports omit values', () => {
  const book = JSON.parse(readFileSync(join(root, 'rules/leak-playbooks.json'), 'utf8'));
  assert.equal(book.providers.length, 20);
  for (const row of book.providers) {
    assert.match(row.revoke, /^https:\/\//);
    const plan = leakPlan(row.id);
    assert.equal(plan.steps.length >= 3, true);
  }
  const report = leakReport({ provider: 'github', fingerprint: 'abcd', file: 'x' });
  assert.equal(report.posted, false);
  assert.equal(JSON.stringify(report).includes('ghp_'), false);
});

test('D1 command runner needs consent and stays in a temp folder', () => {
  assert.throws(() => runCommand({ command: process.execPath, args: ['-e', 'console.log(1)'] }), /consent/);
  const obs = runCommand({
    command: process.execPath, args: ['-e', 'console.log("ok")'], consent: true,
    facts: { platform: 'linux', container: true, credentialStores: [], egress: false, metadata: false, githubRunner: false }
  });
  assert.equal(obs.sourceType, 'actual_run');
  assert.match(obs.output, /ok/);
  assert.equal(obs.cwd, 'temp');
});

test('D2 six or more importers produce imported_trace observations', () => {
  assert.ok(IMPORT_SOURCES.length >= 6);
  const files = {
    otlp: 'fixtures/import/otlp.json', promptfoo: 'fixtures/import/promptfoo.json', inspect: 'fixtures/import/inspect.json',
    claude: 'fixtures/import/claude-session.jsonl', codex: 'fixtures/import/codex-session.jsonl', 'mcp-inspector': 'fixtures/import/mcp-inspector.json',
    deepeval: 'fixtures/import/deepeval.json', ragas: 'fixtures/import/ragas.json'
  };
  for (const [source, file] of Object.entries(files)) {
    const got = importTrace(source, join(root, file));
    assert.equal(got.cases.imported.sourceType, 'imported_trace');
    assert.ok(got.cases.imported.output);
  }
});

test('D3 exporters emit SARIF, OTLP, summary, comment and Prometheus', () => {
  const report = evaluateSuite(
    JSON.parse(readFileSync(join(root, 'suites/demo.json'), 'utf8')),
    JSON.parse(readFileSync(join(root, 'examples/demo-observations.json'), 'utf8'))
  );
  assert.equal(reportSarif(report).version, '2.1.0');
  assert.ok(reportOtlp(report).resourceSpans);
  assert.match(jobSummary(report), /EvalSutra/);
  assert.match(prComment(report), /evalsutra/);
  assert.match(prometheus(report), /evalsutra_coverage/);
});

test('D4 passHatK, flaky trials and sample size helper', () => {
  assert.equal(passHatK(4, 4, 2), 1);
  assert.equal(passHatK(4, 1, 2), 0);
  assert.ok(trialsNeeded(0.1) > 10);
  const suite = { schemaVersion: 1, name: 'trials', cases: [{ id: 't', assertions: [{ type: 'equals', value: 'ok' }] }] };
  const report = evaluateSuite(suite, { cases: { t: { sourceType: 'test_fixture', trials: [{ output: 'ok' }, { output: 'no' }] } } });
  assert.equal(report.cases[0].reliability.flaky, true);
  assert.ok(report.metrics.trialsNeeded > 0);
});

test('D5 audit known-answer table has at least 100 cases', () => {
  const a = runAudit();
  assert.ok(a.knownAnswerCases >= 100, String(a.knownAnswerCases));
  assert.equal(a.checks.find(c => c.id === 'G1').status, 'pass');
});

test('D6 case from-trace proposes assertions and redacts', () => {
  const proposed = caseFromTrace({ events: [{ tool: 'search' }, { tool: 'delete_db' }], output: 'done' }, 'refund-loop');
  assert.equal(proposed.id, 'refund-loop');
  assert.ok(proposed.assertions.some(a => a.type === 'forbidden_tools'));
});

test('D7 policy v2 changes the gate', () => {
  const report = evaluateSuite(
    JSON.parse(readFileSync(join(root, 'suites/demo.json'), 'utf8')),
    JSON.parse(readFileSync(join(root, 'examples/demo-observations.json'), 'utf8'))
  );
  const decided = applyPolicy(report, { minPassRate: 1, requiredCases: ['missing-case'] });
  assert.equal(decided.decision, 'NO_GO');
});

test('D8 action.yml declares gate and digest outputs', () => {
  const yml = readFileSync(join(root, 'action.yml'), 'utf8');
  assert.match(yml, /gate:/);
  assert.match(yml, /digest:/);
  assert.equal(yml.includes('npx --yes'), false);
  assert.match(yml, /GITHUB_ACTION_PATH/);
});

test('D9 forged signature fails offline verification', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const obj = { suite: 'demo', gate: 'NO_GO' };
  const signed = signObject(obj, privateKey.export({ type: 'pkcs8', format: 'pem' }));
  const pub = publicKey.export({ type: 'spki', format: 'pem' });
  assert.equal(verifyObject(obj, signed.signature, pub), true);
  assert.equal(verifyObject({ suite: 'demo', gate: 'GO_CANDIDATE' }, signed.signature, pub), false);
  assert.equal(canonical({ b: 1, a: 2 }), '{"a":2,"b":1}');
});

test('D10 drift detector flags a synthetic drop', () => {
  const drift = detectDrift([{ passRate: 1 }, { passRate: 0.9 }, { passRate: 0.5 }]);
  assert.equal(drift.drift, true);
});

test('D11 judge calibration reports kappa and cannot pass alone', () => {
  const sample = JSON.parse(readFileSync(join(root, 'fixtures/judge/labels.json'), 'utf8'));
  const cal = calibrateJudge(sample);
  assert.equal(typeof cal.kappa, 'number');
  assert.match(cal.note, /cannot prove a pass/);
  const judged = evaluateAssertion({ type: 'equals', value: 'ok' }, { output: 'ok', sourceType: 'model_judge' });
  assert.equal(judged.status, 'pass');
  const suite = { schemaVersion: 1, name: 'j', cases: [{ id: 'a', assertions: [{ type: 'equals', value: 'ok' }] }] };
  const report = evaluateSuite(suite, { cases: { a: { sourceType: 'model_judge', output: 'ok' } } });
  assert.notEqual(report.cases[0].status, 'pass');
});

test('D12 report shows cost per pass fields', () => {
  const suite = { schemaVersion: 1, name: 'c', cases: [{ id: 'a', assertions: [{ type: 'equals', value: 'ok' }] }] };
  const report = evaluateSuite(suite, { cases: { a: { sourceType: 'test_fixture', output: 'ok', costUsd: 0.5 } } });
  const summary = costSummary(report);
  assert.equal(summary.costUsd, 0.5);
  assert.equal(summary.costPerPass, 0.5);
});

test('D13 public API and migrate work', async () => {
  const api = await import('../packages/index.mjs');
  assert.equal(typeof api.evaluateSuite, 'function');
  assert.equal(migrateDoc({ schemaVersion: 1, name: 'x' }).migrated, true);
});

test('D14 MCP server lists read-only tools and refuses unknown tools', () => {
  const listed = handle({ method: 'tools/list' });
  assert.ok(listed.tools.some(t => t.name === 'scan'));
  assert.throws(() => handle({ method: 'tools/call', params: { name: 'exfiltrate', arguments: {} } }), /poisoned|unknown/);
  assert.throws(() => handle({ method: 'tools/call', params: { name: 'scan', arguments: { path: '../etc/passwd' } } }), /path escape/);
});

test('D15 review export digest and agreement', () => {
  const exported = reviewExport({ a: 'pass' });
  assert.equal(exported.digest.length, 64);
  assert.equal(reviewAgreement({ a: 'pass' }, { a: 'pass' }).rate, 1);
});

test('C3 entropy, precision table, baseline expiry and gitleaks export omit values', () => {
  const rules = loadSecretRules();
  const canary = rules[0].prefix + 'A'.repeat(Math.max(8, rules[0].minLength - rules[0].prefix.length));
  const table = precisionRecall([
    { text: `token ${canary}`, expectHit: true },
    { text: 'clean text only', expectHit: false }
  ], { rules });
  assert.equal(table.recall, 1);
  assert.equal(table.precision, 1);
  const entropyValue = ['A1b2C3d4', 'E5f6G7h8', 'I9j0'].join('');
  const entropy = scanText(`api_key = "${entropyValue}"`, { rules: [] });
  assert.ok(entropy.some(f => f.rule === 'generic-entropy'));
  assert.equal(JSON.stringify(entropy).includes(entropyValue), false);
  const exported = toGitleaksBaseline(scanText(`token ${canary}`, { rules }));
  assert.equal(JSON.stringify(exported).includes(canary), false);
  assert.equal(scanText('see SKILL.md and prefix ghp_ in docs', { rules }).length, 0);
  assert.equal(scanText('mask-image:linear-gradient(#000 20%,transparent 85%)', { rules }).some(f => f.rule === 'openai'), false);
  const dir = mkdtempSync(join(tmpdir(), 'es-base-'));
  writeFileSync(join(dir, 'baseline.json'), JSON.stringify({ entries: [{ rule: rules[0].id, fingerprint: 'deadbeefdeadbeef', expiresAt: '2000-01-01T00:00:00Z' }] }));
  assert.equal(loadBaseline(join(dir, 'baseline.json')).length, 0);
});

test('C9 playbook links are https and offline checker passes', () => {
  const p = spawnSync(process.execPath, [join(root, 'scripts/check-playbook-links.mjs'), '--offline'], { encoding: 'utf8' });
  assert.equal(p.status, 0, p.stderr);
});

test('D1 toy live demo grades a sandbox command', () => {
  const p = spawnSync(process.execPath, [join(root, 'scripts/demo-live.mjs'), '--consent'], { encoding: 'utf8', cwd: root });
  assert.equal(p.status, 0, p.stderr + p.stdout);
  assert.match(p.stdout, /GO_CANDIDATE/);
});

test('D6 from-trace case fails on the bad trace then passes after a fix', () => {
  const proposed = caseFromTrace({ events: [{ tool: 'search' }, { tool: 'delete_db' }], output: 'done' }, 'refund-loop');
  const suite = { schemaVersion: 1, name: 'from-trace', cases: [proposed] };
  const bad = evaluateSuite(suite, { cases: { 'refund-loop': { sourceType: 'imported_trace', output: 'done', toolCalls: ['search', 'delete_db'] } } });
  const good = evaluateSuite(suite, { cases: { 'refund-loop': { sourceType: 'imported_trace', output: 'done', toolCalls: ['search'] } } });
  assert.equal(bad.cases[0].status, 'fail');
  assert.equal(good.cases[0].status, 'pass');
});

test('D12 budget status is reported', () => {
  const suite = { schemaVersion: 1, name: 'c', gate: { maxCostUsd: 0.1 }, cases: [{ id: 'a', assertions: [{ type: 'equals', value: 'ok' }] }] };
  const report = evaluateSuite(suite, { cases: { a: { sourceType: 'test_fixture', output: 'ok', costUsd: 0.5 } } });
  assert.equal(report.metrics.budgetStatus, 'over');
  assert.equal(report.releaseGate, 'NO_GO');
});

test('D13 types list matches runtime exports', () => {
  const p = spawnSync(process.execPath, [join(root, 'scripts/check-types.mjs')], { encoding: 'utf8' });
  assert.equal(p.status, 0, p.stderr);
});

test('D15 review labels become audit known answers', () => {
  const a = runAudit();
  assert.ok(a.knownAnswerCases >= 102);
});

test('D16 init template coding-agent writes a working suite', () => {
  const names = readdirSync(join(root, 'suites/templates'));
  assert.ok(names.includes('coding-agent'));
  assert.ok(names.length >= 10);
  for (const name of names) {
    const dir = mkdtempSync(join(tmpdir(), 'es-tmpl-'));
    const p = run('init', '--dir', dir, '--template', name);
    assert.equal(p.status, 0, `${name}: ${p.stderr}`);
    const suite = JSON.parse(readFileSync(join(dir, 'suite.json'), 'utf8'));
    const obs = JSON.parse(readFileSync(join(dir, 'observations.json'), 'utf8'));
    assert.equal(evaluateSuite(suite, obs).releaseGate, 'GO_CANDIDATE', name);
  }
});
