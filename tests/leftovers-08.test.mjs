// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gradePlayground } from '../packages/core/playground.mjs';
import { upgradeCheck, RELEASED_VERSIONS } from '../packages/core/upgrade.mjs';
import { verifyReport, readJson } from '../packages/core/evaluate.mjs';
import { toHtml, toCompareHtml } from '../packages/reporters/index.mjs';
import { allowAutomerge } from '../scripts/automerge-policy.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(root, 'packages/cli/evalsutra.mjs');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd: root });

test('E2 playground grades demo and refuses weak source pass', () => {
  const suite = readJson(join(root, 'suites/demo.json'));
  const good = gradePlayground(suite, readJson(join(root, 'examples/demo-observations.json')));
  assert.equal(good.releaseGate, 'GO_CANDIDATE');
  const weak = gradePlayground(
    { schemaVersion: 1, name: 'weak', cases: [{ id: 'c1', assertions: [{ type: 'contains', value: 'ok' }] }] },
    { cases: { c1: { sourceType: 'model_judge', output: 'ok' } } }
  );
  assert.equal(weak.cases[0].status, 'inconclusive');
  assert.throws(() => gradePlayground({}, {}), /suite.cases/);
});

test('E2 playground regex bounds and unsupported type stay honest', () => {
  const bad = gradePlayground(
    { cases: [{ id: 'c1', assertions: [{ type: 'regex', value: '(' }] }] },
    { cases: { c1: { sourceType: 'actual_run', output: 'x' } } }
  );
  assert.equal(bad.cases[0].assertions[0].status, 'error');
  const extra = gradePlayground(
    { cases: [{ id: 'c1', assertions: [{ type: 'json_path', value: 'a' }] }] },
    { cases: { c1: { sourceType: 'actual_run', output: '{}' } } }
  );
  assert.equal(extra.cases[0].assertions[0].status, 'not_supported');
});

test('E3 HTML report starts with summary, chart, filters, drill-down, JSON, CSP', () => {
  const report = readJson(join(root, 'fixtures/reports/0.7.0-demo.json'));
  const html = toHtml(report);
  assert.match(html, /What was proven/);
  assert.match(html, /Stacked status bar/);
  assert.match(html, /Filter cases/);
  assert.match(html, /Case drill-down/);
  assert.match(html, /Same data as JSON/);
  assert.match(html, /Content-Security-Policy/);
  assert.doesNotMatch(html, /<script\b/i);
  const cmp = toCompareHtml({ verdict: 'PASS', baseline: 'a', candidate: 'b', changes: [{ id: 'c1', before: 'pass', after: 'pass', change: 'same' }] });
  assert.match(cmp, /Side-by-side/);
});

test('F14 every released golden report verifies and doctor --upgrade is clean', () => {
  for (const v of RELEASED_VERSIONS) {
    const report = JSON.parse(readFileSync(join(root, 'fixtures/reports', `${v}-demo.json`), 'utf8'));
    const verified = verifyReport(report);
    assert.equal(verified.ok, true, `${v}: ${verified.problems.join('; ')}`);
  }
  const result = upgradeCheck({
    suite: readJson(join(root, 'suites/demo.json')),
    observations: readJson(join(root, 'examples/demo-observations.json')),
    reportsDir: join(root, 'fixtures/reports'),
    provenance: { tool: 'evalsutra@test', node: 'v22.0.0', platform: 'test' }
  });
  assert.equal(result.ok, true, JSON.stringify(result.missing));
  const cliUp = run('doctor', '--upgrade', '--json');
  assert.equal(cliUp.status, 0, cliUp.stderr);
});

test('F2 verify-install stays offline and brand files exist', () => {
  const v = run('verify-install', '--json');
  assert.equal(v.status, 1, v.stderr);
  assert.match(v.stdout, /no-manifest/);
  assert.ok(readdirSync(join(root, 'assets/brand/svg')).includes('logo-horizontal-light.svg'));
});

test('quality automerge policy rejects major and failed checks', () => {
  assert.equal(allowAutomerge({ actor: 'dependabot[bot]', updateType: 'major', depType: 'dev', files: ['.github/workflows/ci.yml'], checksGreen: true, automergeEnabled: true }), false);
  assert.equal(allowAutomerge({ actor: 'dependabot[bot]', updateType: 'patch', depType: 'dev', files: ['.github/workflows/ci.yml'], checksGreen: true, automergeEnabled: true }), true);
});

test('E2 playground covers remaining assertion branches and missing observation', () => {
  const missing = gradePlayground(
    { name: 'm', cases: [{ id: 'c1', assertions: [{ type: 'equals', value: 'ok' }] }] },
    { cases: {} }
  );
  assert.equal(missing.cases[0].assertions[0].reason, 'NO_OBSERVATION');
  const suite = {
    name: 'branches',
    cases: [{
      id: 'c1',
      critical: true,
      assertions: [
        { type: 'normalized_equals', value: 'Hello World' },
        { type: 'equals', value: 'Hello World' },
        { type: 'contains', value: 'Hello' },
        { type: 'not_contains', value: 'nope' },
        { type: 'regex', value: 'Hello' },
        { type: 'json_has_keys', keys: ['a'] },
        { type: 'forbidden_tools', tools: ['export'] },
        { type: 'required_tools', tools: ['search'] },
        { type: 'tool_order', tools: ['search', 'read'] },
        { type: 'max_steps', value: 3 },
        { type: 'max_latency_ms', value: 50 }
      ]
    }]
  };
  const obs = { cases: { c1: { sourceType: 'actual_run', output: 'Hello World', toolCalls: ['search', 'read'], latencyMs: 10 } } };
  const graded = gradePlayground(suite, obs);
  assert.equal(graded.cases[0].assertions.find(a => a.type === 'json_has_keys').status, 'fail');
  const jsonOk = gradePlayground(
    { cases: [{ id: 'c1', assertions: [{ type: 'json_has_keys', keys: ['a'] }, { type: 'forbidden_tools', tools: ['export'] }, { type: 'required_tools', tools: ['search'] }, { type: 'tool_order', tools: ['search'] }, { type: 'max_steps', value: 2 }, { type: 'max_latency_ms', value: 20 }, { type: 'regex', value: '' }] }] },
    { cases: { c1: { sourceType: 'actual_run', output: '{"a":1}', toolCalls: ['search'], latencyMs: 5 } } }
  );
  assert.equal(jsonOk.cases[0].assertions[0].status, 'pass');
  assert.equal(jsonOk.cases[0].assertions.find(a => a.type === 'regex').status, 'error');
  const badJson = gradePlayground(
    { cases: [{ id: 'c1', assertions: [{ type: 'json_has_keys', keys: ['a'] }] }] },
    { cases: { c1: { sourceType: 'actual_run', output: 'not-json' } } }
  );
  assert.equal(badJson.cases[0].assertions[0].reason, 'NOT_JSON');
  const noOut = gradePlayground(
    { cases: [{ id: 'c1', assertions: [{ type: 'contains', value: 'x' }, { type: 'max_steps', value: 1 }, { type: 'max_latency_ms', value: 1 }] }] },
    { cases: { c1: { sourceType: 'actual_run' } } }
  );
  assert.equal(noOut.cases[0].status, 'inconclusive');
  assert.throws(() => gradePlayground({ cases: [] }, {}), /observations.cases/);
});

test('E3 HTML report covers NO_GO, REVIEW, tags, reliability, and missing interval', () => {
  const base = readJson(join(root, 'fixtures/reports/0.7.0-demo.json'));
  const noGo = toHtml({ ...base, releaseGate: 'NO_GO', gateReason: 'critical', cases: [{ id: 'x', status: 'fail', critical: true, sourceType: 'actual_run', tags: ['sec'], assertions: [{ type: 'equals', status: 'fail', reason: 'MISMATCH', detail: 'no' }], reliability: { n: 2, c: 1, flaky: true } }], metrics: { ...base.metrics, caseLevel: {}, passRate: null, coverage: null } });
  assert.match(noGo, /Do not ship/);
  assert.match(noGo, /filter-tag-sec/);
  assert.match(noGo, /flaky/);
  assert.match(noGo, /not measured/);
  const review = toHtml({ ...base, releaseGate: 'REVIEW', cases: [{ id: 'y', status: 'inconclusive', assertions: [{ type: 'equals', status: 'inconclusive' }] }] });
  assert.match(review, /Collect the missing evidence/);
});

test('F14 upgradeCheck reports missing goldens and status diffs', () => {
  const empty = upgradeCheck({
    suite: readJson(join(root, 'suites/demo.json')),
    observations: readJson(join(root, 'examples/demo-observations.json')),
    reportsDir: join(root, 'fixtures/reports-missing'),
    provenance: { tool: 'evalsutra@test', node: 'v22.0.0', platform: 'test' }
  });
  assert.equal(empty.ok, false);
  assert.ok(empty.missing.length > 0);
  const dir = mkdtempSync(join(tmpdir(), 'es-up-'));
  const old = readJson(join(root, 'fixtures/reports/0.7.0-demo.json'));
  old.releaseGate = 'NO_GO';
  old.cases[0].status = 'fail';
  writeFileSync(join(dir, '0.7.0-demo.json'), JSON.stringify(old));
  const diff = upgradeCheck({
    suite: readJson(join(root, 'suites/demo.json')),
    observations: readJson(join(root, 'examples/demo-observations.json')),
    reportsDir: dir,
    provenance: { tool: 'evalsutra@test', node: 'v22.0.0', platform: 'test' }
  });
  assert.equal(diff.ok, false);
  assert.ok(diff.reports[0].diffs.length > 0);
});

test('quality check scripts pass clean and reject planted bad titles', () => {
  const scripts = ['check-seo.mjs', 'check-aeo.mjs', 'check-architecture.mjs', 'check-compare.mjs', 'check-safety-net.mjs', 'check-workflows.mjs', 'check-brand.mjs', 'check-ruleset.mjs', 'check-repo-settings.mjs', 'check-discoverability.mjs', 'automerge-policy.mjs'];
  for (const name of scripts) {
    const r = spawnSync(process.execPath, [join(root, 'scripts', name)], { encoding: 'utf8', cwd: root });
    assert.equal(r.status, 0, `${name}: ${r.stderr || r.stdout}`);
  }
  const bad = spawnSync(process.execPath, [join(root, 'scripts/check-pr-title.mjs'), 'nope'], { encoding: 'utf8', cwd: root });
  assert.equal(bad.status, 1);
  const good = spawnSync(process.execPath, [join(root, 'scripts/check-pr-title.mjs'), 'feat: leftover 0.8.0 checks'], { encoding: 'utf8', cwd: root });
  assert.equal(good.status, 0, good.stderr);
});

test('report-only issue script rejects missing files and workflow stays quote-safe', () => {
  const missing = spawnSync(process.execPath, [join(root, 'scripts/report-only-issue.mjs')], { encoding: 'utf8', cwd: root, env: { ...process.env, SETTINGS_FILE: '', DISCOVER_FILE: '' } });
  assert.equal(missing.status, 1);
  const yml = readFileSync(join(root, '.github/workflows/report-only.yml'), 'utf8');
  assert.match(yml, /scripts\/report-only-issue\.mjs/);
  assert.equal(yml.includes("--jq '"), false);
  const automerge = readFileSync(join(root, '.github/workflows/dependabot-automerge.yml'), 'utf8');
  assert.match(automerge, /github\.event\.pull_request\.user\.login == 'dependabot\[bot\]'/);
  assert.equal(automerge.includes("github.actor == 'dependabot[bot]'"), false);
});
