// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT, runScript, withCopy } from './helpers/copy-repo.mjs';
import { lintPost } from '../scripts/check-launch.mjs';
import { launchFacts } from '../scripts/build-launch.mjs';
import { addSnapshot, refreshTrending } from '../scripts/refresh-data.mjs';
import { checkedWithText, withFooter } from '../packages/reporters/checked-with.mjs';

const PATHS = ['data', 'benchmarks', 'package.json', 'README.md', 'documents/evalsutra', 'docs/launch', 'docs/brand', 'docs/trending.md', 'suites', 'examples', '.github/workflows/refresh-data.yml'];

test('OSC-76 launch check passes clean and fails on planted faults', () => {
  const clean = runScript('scripts/check-launch.mjs');
  assert.equal(clean.status, 0, clean.stderr);
  withCopy(PATHS, ({ dir, editJson, remove }) => {
    assert.equal(runScript('scripts/check-launch.mjs', [], dir).status, 0);
    editJson('data/launch.json', d => { d.posts[0].body += ' This is revolutionary and 9999 times faster.'; });
    remove('docs/brand/cards/release.svg');
    const bad = runScript('scripts/check-launch.mjs', [], dir);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /hype word/);
    assert.match(bad.stderr, /number 9999/);
    assert.match(bad.stderr, /missing share card release/);
  });
  withCopy([], ({ dir }) => assert.equal(runScript('scripts/check-launch.mjs', [], dir).status, 1));
});

test('OSC-76 post lint rejects length, vote asking and missing disclosure', () => {
  const facts = launchFacts();
  const post = { id: 'x', limit: 20, titleLimit: 5, rules: 'https://example.com', title: 'Too long title', body: 'Please upvote this project today.' };
  const errors = lintPost(post, facts).join('\n');
  assert.match(errors, /title over/);
  assert.match(errors, /body over/);
  assert.match(errors, /unethical/);
  assert.match(errors, /author built/);
});

test('OSC-76 refresh helpers keep one snapshot per day and sort topics', () => {
  const g = addSnapshot({ snapshots: [{ date: '2026-01-01', stars: 1 }] }, { date: '2026-01-01', stars: 2 });
  assert.deepEqual(g.snapshots, [{ date: '2026-01-01', stars: 2 }]);
  const t = refreshTrending({ topics: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }, '2026-02-01', { a: 1, b: 5 });
  assert.deepEqual(t.topics.map(x => x.id), ['b', 'a', 'c']);
  assert.equal(runScript('scripts/refresh-data.mjs', ['nope']).status, 1);
});

test('OSC-76 Checked with EvalSutra badge is opt-in plain text', () => {
  const cli = (...a) => spawnSync(process.execPath, [join(ROOT, 'packages/cli/evalsutra.mjs'), 'report', '--in', 'fixtures/reports/0.7.0-demo.json', ...a], { cwd: ROOT, encoding: 'utf8' });
  const plain = cli('--format', 'md');
  assert.equal(plain.status, 0, plain.stderr);
  assert.doesNotMatch(plain.stdout, /Checked with EvalSutra/);
  const badge = cli('--format', 'badge');
  assert.equal(badge.status, 0, badge.stderr);
  assert.match(badge.stdout, /^Checked with EvalSutra \d+\.\d+\.\d+: [A-Z_]+, \d+ of \d+ cases passed\n$/);
  assert.doesNotMatch(badge.stdout, /https?:/);
  for (const f of ['md', 'html', 'junit']) assert.match(cli('--format', f, '--badge').stdout, /Checked with EvalSutra/);
  assert.equal(cli('--format', 'toString').status, 1);
  assert.equal(checkedWithText({}, '1.0.0'), 'Checked with EvalSutra 1.0.0: UNKNOWN, 0 of 0 cases passed');
  assert.equal(withFooter('html', 'x', 'y'), 'x<footer><p>y</p></footer>');
  assert.equal(withFooter('badge', 'x', 'y'), 'x');
});
