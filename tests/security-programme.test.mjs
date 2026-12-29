// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// F12 security programme: every check has a clean case (exit 0) and planted-bad cases (exit 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findActionRefs, main as pinnedMain } from '../scripts/check-pinned-actions.mjs';
import { compareScorecard, main as scorecardMain } from '../scripts/check-scorecard.mjs';
import { checkProgramme, liveReport, main as securityMain } from '../scripts/check-security-programme.mjs';
import { judgeSecurityPage, REQUIRED_ITEMS } from '../scripts/security-page-judge.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const quiet = () => {};
const node = (script, ...args) => spawnSync(process.execPath, [join(root, script), ...args], { encoding: 'utf8', cwd: root });
const json = p => JSON.parse(readFileSync(join(root, p), 'utf8'));

function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'es-f12-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function put(dir, path, body) {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), body);
}
function copyRepo(t) {
  const dir = temp(t);
  const skip = new Set(['.git', 'node_modules', 'artifacts', 'steering', `documents${sep}evalsutra${sep}html`, `documents${sep}evalsutra${sep}evidence`, 'assets']);
  cpSync(root, dir, { recursive: true, filter: src => !skip.has(relative(root, src)) && !src.split(sep).includes('node_modules') });
  return dir;
}
function edit(dir, path, from, to) {
  const before = readFileSync(join(dir, path), 'utf8').replace(/\r\n/g, '\n');
  const after = before.replace(from, to);
  assert.notEqual(after, before, `planted edit did not apply to ${path}`);
  writeFileSync(join(dir, path), after);
}

test('pinned actions: the repository is clean (exit 0)', () => {
  const r = node('scripts/check-pinned-actions.mjs');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /pinned actions ok: \d+ references/);
});

test('pinned actions: tag, branch, short SHA and untagged docker refs are rejected (exit 1)', t => {
  for (const spec of ['actions/checkout@v4', 'actions/checkout@main', 'actions/checkout@3d3c42e', 'docker://alpine:3.20', 'owner/repo/.github/workflows/x.yml@v1']) {
    const dir = temp(t);
    put(dir, '.github/workflows/bad.yml', `jobs:\n  a:\n    steps:\n      - uses: ${spec} # @${'a'.repeat(40)}\n`);
    assert.equal(pinnedMain(['--root', dir], { log: quiet, error: quiet }), 1, spec);
    assert.equal(node('scripts/check-pinned-actions.mjs', '--root', dir).status, 1, spec);
  }
});

test('pinned actions: composite actions, quoted and local refs are handled, empty tree is not a pass', t => {
  const dir = temp(t);
  assert.equal(pinnedMain(['--root', dir], { log: quiet, error: quiet }), 1);
  put(dir, '.github/workflows/ok.yaml', `jobs:\n  a:\n    uses: ./.github/workflows/local.yml\n  b:\n    steps:\n      # uses: skipped/comment@v1\n      - { uses: "a/b@${'b'.repeat(40)}" }\n      - uses: docker://alpine@sha256:${'c'.repeat(64)}\n`);
  assert.equal(pinnedMain(['--root', dir], { log: quiet, error: quiet }), 0);
  put(dir, '.github/actions/x/action.yml', 'runs:\n  using: composite\n  steps:\n    - uses: a/b@v2\n');
  put(dir, 'action.yml', 'runs:\n  steps:\n    - uses: c/d@v3\n');
  assert.deepEqual(findActionRefs(dir).filter(r => !r.pinned).map(r => r.spec).sort(), ['a/b@v2', 'c/d@v3']);
});

const floor = { score: 5.7, checks: { License: 10, 'Pinned-Dependencies': 8 } };
const result = { score: 5.7, checks: [{ name: 'License', score: 10 }, { name: 'Pinned-Dependencies', score: 9 }] };

test('scorecard: the recorded result meets the committed floor (exit 0)', () => {
  const r = node('scripts/check-scorecard.mjs', '--result', 'tests/fixtures/scorecard-recorded.json');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /scorecard ok/);
  assert.deepEqual(compareScorecard(floor, result), []);
});

test('scorecard: a planted aggregate or per-check drop is rejected (exit 1)', t => {
  const dir = temp(t);
  const recorded = json('tests/fixtures/scorecard-recorded.json');
  put(dir, 'drop.json', JSON.stringify({ ...recorded, score: recorded.score - 0.1 }));
  const r = node('scripts/check-scorecard.mjs', '--result', join(dir, 'drop.json'));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /DROP: aggregate/);
  assert.match(compareScorecard(floor, { ...result, checks: [{ name: 'License', score: 0 }, result.checks[1]] })[0], /DROP: License/);
});

test('scorecard: missing or inconclusive values are NOT_RUN, never a pass', t => {
  assert.match(compareScorecard(floor, {})[0], /NOT_RUN/);
  assert.match(compareScorecard(floor, null)[0], /NOT_RUN/);
  assert.match(compareScorecard(floor, { score: 6, checks: [{ name: 'License', score: -1 }] }).join('\n'), /NOT_RUN: License[\s\S]*NOT_RUN: Pinned/);
  assert.match(compareScorecard({}, result)[0], /NOT_RUN: floor/);
  const dir = temp(t);
  put(dir, 'junk.json', '{nope');
  assert.equal(node('scripts/check-scorecard.mjs', '--result', join(dir, 'junk.json')).status, 1);
  assert.equal(node('scripts/check-scorecard.mjs').status, 1);
});

test('scorecard: live mode uses the injected fetch and reports drop or NOT_RUN', async () => {
  const lines = [];
  const io = { log: l => lines.push(l), error: l => lines.push(l) };
  const reply = (ok, body) => async () => ({ ok, status: ok ? 200 : 503, text: async () => body });
  const good = readFileSync(join(root, 'tests/fixtures/scorecard-recorded.json'), 'utf8');
  assert.equal(await scorecardMain(['--live'], { ...io, fetchImpl: reply(true, good) }), 0);
  assert.equal(await scorecardMain(['--live'], { ...io, fetchImpl: reply(false, '') }), 1);
  assert.equal(await scorecardMain(['--live'], { ...io, fetchImpl: reply(true, 'x'.repeat(2_000_000)) }), 1);
  assert.equal(await scorecardMain(['--live'], { ...io, fetchImpl: async () => { throw new Error('offline'); } }), 1);
  assert.match(lines.join('\n'), /NOT_RUN: .*offline/);
});

test('security programme: the repository is clean (exit 0)', () => {
  assert.deepEqual(checkProgramme(root), []);
  const r = node('scripts/check-security-programme.mjs');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /security programme ok/);
});

const PLANTED = [
  ['expired security.txt', 'documents/evalsutra/security.txt', /Expires: .*/, 'Expires: 2026-01-01T00:00:00.000Z', /Expires/],
  ['security.txt more than a year out', 'documents/evalsutra/security.txt', /Expires: .*/, 'Expires: 2031-01-01T00:00:00.000Z', /Expires/],
  ['security.txt without contact', 'documents/evalsutra/security.txt', /Contact: .*\n/, '', /Contact/],
  ['Pages drops hidden files', '.github/workflows/pages.yml', /include-hidden-files: true/, 'include-hidden-files: false', /include-hidden-files/],
  ['missing page item', 'documents/evalsutra/19-security-glance.md', /\n\| CVE path \|.*/, '', /CVE path/],
  ['item without proof link', 'documents/evalsutra/19-security-glance.md', /(\n\| Dependabot \|[^|]*\|)[^\n]*/, '$1 trust me |', /Dependabot.*proof/],
  ['proof link to a missing file', 'documents/evalsutra/19-security-glance.md', 'blob/main/SECURITY.md', 'blob/main/NOPE.md', /NOPE\.md/],
  ['fake Best Practices badge', 'README.md', '## Security', '[![bp](https://www.bestpractices.dev/projects/1/badge)](https://www.bestpractices.dev/projects/1)\n\n## Security', /Best Practices badge/],
  ['registered badge removed from README', 'README.md', /\[!\[OpenSSF Best Practices\][^\n]*\n/, '', /Best Practices badge/],
  ['score that was not read', 'documents/evalsutra/19-security-glance.md', /Scorecard \d+\.\d/g, 'Scorecard 9.9', /score/i],
  ['missing Scorecard badge', 'README.md', /\[!\[OpenSSF Scorecard\][^\n]*\n/, '', /Scorecard badge/],
  ['badge for another repo', 'README.md', 'api.scorecard.dev/projects/github.com/shahvatsalofficial/evalsutra/badge', 'api.scorecard.dev/projects/github.com/ossf/scorecard/badge', /badge/i],
  ['response time removed', 'SECURITY.md', 'acknowledge in 3 days', 'acknowledge soon', /3 days/],
  ['node versions drift from CI', '.github/workflows/ci.yml', "node: ['22', '24', '26']", "node: ['22', '24', '28']", /Node/],
  ['Met answer without justification', '.bestpractices.json', /"floss_license_justification": "[^"]*"/, '"floss_license_justification": ""', /floss_license/],
  ['unknown answer value', '.bestpractices.json', '"floss_license_status": "Met"', '"floss_license_status": "Yes"', /floss_license/]
];

test('security programme: every planted defect is rejected (exit 1)', t => {
  const dir = copyRepo(t);
  assert.deepEqual(checkProgramme(dir), [], 'clean copy');
  for (const [name, path, from, to, expected] of PLANTED) {
    const original = readFileSync(join(dir, path), 'utf8');
    edit(dir, path, from, to);
    const errors = [];
    assert.equal(securityMain(['--root', dir], { log: quiet, error: l => errors.push(l) }), 1, name);
    assert.match(errors.join('\n'), expected, name);
    writeFileSync(join(dir, path), original);
  }
});

test('security programme: a registered project must show its own badge, and missing files never pass', t => {
  const dir = copyRepo(t);
  put(dir, '.github/bestpractices-status.json', JSON.stringify({ registered: true, id: 42, readAt: '2026-12-24' }));
  assert.match(checkProgramme(dir).join('\n'), /badge 42/);
  rmSync(join(dir, '.bestpractices.json'));
  assert.match(checkProgramme(dir).join('\n'), /\.bestpractices\.json/);
  assert.equal(securityMain(['--root', temp(t)], { log: quiet, error: quiet }), 1);
});

test('security programme: live report is report-only text built from the injected fetch', async () => {
  const now = new Date('2026-12-24T00:00:00Z');
  const replies = map => async url => {
    const hit = Object.entries(map).find(([k]) => String(url).startsWith(k));
    if (!hit) throw new Error('unexpected url');
    return { ok: hit[1][0] === 200, status: hit[1][0], text: async () => hit[1][1] };
  };
  const txt = readFileSync(join(root, 'documents/evalsutra/security.txt'), 'utf8');
  const clean = await liveReport({ now, fetchImpl: replies({ 'https://shahvatsalofficial.github.io/': [200, txt], 'https://www.bestpractices.dev/': [200, '[]'] }) });
  assert.match(clean.join('\n'), /security\.txt served/);
  assert.match(clean.join('\n'), /not registered/);
  const bad = await liveReport({ now: new Date('2027-12-10T00:00:00Z'), fetchImpl: replies({ 'https://shahvatsalofficial.github.io/': [200, txt], 'https://www.bestpractices.dev/': [200, '[{"id":7}]'] }) });
  assert.match(bad.join('\n'), /expires within 30 days/);
  assert.match(bad.join('\n'), /registered as 7; update/);
  const known = await liveReport({ now, fetchImpl: replies({ 'https://shahvatsalofficial.github.io/': [200, txt], 'https://www.bestpractices.dev/': [200, '[{"id":18885}]'] }) });
  assert.match(known.join('\n'), /registered as 18885 \(passing\)/);
  const down = await liveReport({ now, fetchImpl: replies({ 'https://shahvatsalofficial.github.io/': [404, ''] }) });
  assert.match(down.join('\n'), /NOT_RUN: security\.txt HTTP 404[\s\S]*NOT_RUN: bestpractices/);
  const lines = [];
  assert.equal(await securityMain(['--live'], { log: l => lines.push(l), error: quiet, now, fetchImpl: replies({}) }), 0);
  assert.match(lines.join('\n'), /NOT_RUN/);
});

test('built security page keeps GitHub .md proof links and rewrites only local docs', () => {
  const html = readFileSync(join(root, 'documents/evalsutra/html/19-security-glance.html'), 'utf8');
  assert.match(html, /href="https:\/\/github\.com\/shahvatsalofficial\/evalsutra\/blob\/main\/SECURITY\.md"/);
  assert.doesNotMatch(html, /SECURITY\.html/);
  assert.match(html, /href="20-stability\.html"/);
});

test('Pages build serves /.well-known/security.txt', t => {
  const dir = temp(t);
  const r = node('scripts/pages-extra.mjs', dir);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(dir, '.well-known/security.txt')));
});

const metrics = { viewport: 390, scrollWidth: 390, items: [...REQUIRED_ITEMS], itemsWithoutLink: [], figureVisible: true, clipped: [] };

test('security page judge: clean metrics pass and each planted layout or content defect fails', () => {
  assert.deepEqual(judgeSecurityPage(metrics), []);
  assert.match(judgeSecurityPage({ ...metrics, scrollWidth: 500 })[0], /overflow/);
  assert.match(judgeSecurityPage({ ...metrics, items: metrics.items.slice(1) })[0], /missing item/);
  assert.match(judgeSecurityPage({ ...metrics, itemsWithoutLink: ['CodeQL'] })[0], /no proof link/);
  assert.match(judgeSecurityPage({ ...metrics, figureVisible: false })[0], /picture/);
  assert.match(judgeSecurityPage({ ...metrics, clipped: ['.tw'] })[0], /outside the viewport/);
  assert.match(judgeSecurityPage(null)[0], /NOT_RUN/);
});

test('CI wiring: fixture checks, fuzz, locked tool installs and job-level write permissions', () => {
  const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n');
  const quality = read('.github/workflows/quality.yml');
  for (const step of ['node scripts/check-pinned-actions.mjs', 'node scripts/check-scorecard.mjs --result tests/fixtures/scorecard-recorded.json', 'node scripts/check-security-programme.mjs', 'npm ci --prefix fuzz', 'node fuzz/check.js']) assert.ok(quality.includes(step), step);
  for (const name of ['quality.yml', 'publish.yml', 'visual.yml']) assert.doesNotMatch(read(`.github/workflows/${name}`), /\bnpm (install|i)\b/, name);
  for (const name of ['release.yml', 'publish.yml', 'dependabot-automerge.yml']) {
    const top = read(`.github/workflows/${name}`).split('\njobs:')[0];
    assert.doesNotMatch(top, /:\s*write\b/, name);
  }
  assert.match(read('.github/workflows/release.yml'), /\.intoto\.jsonl/);
  const report = read('.github/workflows/report-only.yml');
  assert.match(report, /check-scorecard\.mjs --live/);
  assert.match(report, /check-security-programme\.mjs --live/);
  for (const p of ['fuzz/package.json', '.github/ci-tools/package.json']) {
    const pkg = json(p);
    assert.equal(pkg.dependencies, undefined, p);
    for (const v of Object.values(pkg.devDependencies)) assert.match(v, /^\d+\.\d+\.\d+$/, p);
  }
  assert.equal(json('package.json').dependencies, undefined);
});
