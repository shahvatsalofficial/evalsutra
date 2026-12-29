// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runScript, withCopy } from './helpers/copy-repo.mjs';
import { jobsOf, allowedEndpoints, linkHosts } from '../scripts/check-workflows.mjs';
import { added } from '../scripts/osv-diff.mjs';

const PATHS = ['.github/workflows', '.github/rulesets/main.json', '.github/scorecard-floor.json', 'README.md', 'docs/ci.md', 'data/compare.json', 'documents/evalsutra/10-ci-cd-and-release.md'];

test('OSC-198 workflow check passes clean and fails on planted faults', () => {
  const clean = runScript('scripts/check-workflows.mjs');
  assert.equal(clean.status, 0, clean.stderr);
  withCopy(PATHS, ({ dir, edit, editJson, remove }) => {
    assert.equal(runScript('scripts/check-workflows.mjs', [], dir).status, 0);
    edit('.github/workflows/security.yml', t => t.replace('fail-on-severity: high', 'fail-on-severity: critical').replace(/allow-licenses:.*/, ''));
    edit('.github/workflows/ci.yml', t => t.replace(/ {4}permissions:\r?\n {6}contents: read\r?\n/, ''));
    edit('.github/workflows/ci.yml', t => t.replace('--offline', '').replace('egress-policy: block', 'egress-policy: audit'));
    edit('.github/workflows/pr-title.yml', t => t.replace('cancel-in-progress: true', 'cancel-in-progress: false'));
    editJson('.github/scorecard-floor.json', d => { d.target = 5; });
    remove('.github/workflows/scorecard.yml');
    edit('README.md', t => t.replace('## How this repo protects itself', '## Protection'));
    const bad = runScript('scripts/check-workflows.mjs', [], dir);
    assert.equal(bad.status, 1);
    for (const want of [/fail on high severity/, /licence allow-list/, /a job has no permissions/, /internal links offline/, /missing harden-runner/, /cancel older runs/, /target must be 8/, /missing workflow scorecard\.yml/, /protection section/]) assert.match(bad.stderr, want);
  });
  withCopy([], ({ dir }) => assert.equal(runScript('scripts/check-workflows.mjs', [], dir).status, 1));
  assert.deepEqual(jobsOf('name: x'), []);
});

test('OSC-2005 egress stays in block mode and diagrams feed CI gate', () => {
  assert.equal(allowedEndpoints('steps:'), null);
  assert.deepEqual(linkHosts('https://B.example.org/x https://a.example.org https://b.example.org'), ['a.example.org', 'b.example.org']);
  withCopy(PATHS, ({ dir, edit, editJson }) => {
    edit('.github/workflows/ci.yml', t => t.replace('diagrams, links, pack]', 'links, pack]').replace('api.github.com:443', '*:80'));
    edit('README.md', t => `${t}\nhttps://new-host.example.org/\n`);
    editJson('data/compare.json', d => { d.tools[1].source = 'https://moved.example.org/'; });
    editJson('.github/scorecard-floor.json', d => { d.score = 7; });
    const bad = runScript('scripts/check-workflows.mjs', [], dir);
    assert.equal(bad.status, 1);
    for (const want of [/diagram render feeding CI gate/, /invalid endpoint \*:80/, /allow new-host\.example\.org:443/, /allow moved\.example\.org:443/, /floor must be 7\.3/]) assert.match(bad.stderr, want);
    edit('data/compare.json', () => '{');
    assert.match(runScript('scripts/check-workflows.mjs', [], dir).stderr, /compare\.json is unreadable/);
  });
});

test('OSC-198 OSV diff fails only on vulnerabilities a change adds', () => {
  const report = ids => ({ results: [{ packages: [{ package: { name: 'p', version: '1.0.0' }, vulnerabilities: ids.map(id => ({ id })) }] }] });
  assert.deepEqual(added(report(['A']), report(['A'])), []);
  assert.deepEqual(added(report(['A']), report(['A', 'B'])), ['p B']);
  withCopy([], ({ dir }) => {
    const base = join(dir, 'base.json'), head = join(dir, 'head.json');
    writeFileSync(base, JSON.stringify(report(['A'])));
    writeFileSync(head, JSON.stringify(report(['A', 'B'])));
    assert.equal(runScript('scripts/osv-diff.mjs', [base, base]).status, 0);
    assert.equal(runScript('scripts/osv-diff.mjs', [base, head]).status, 1);
    assert.match(runScript('scripts/osv-diff.mjs', ['--report', head]).stdout, /2 findings/);
    assert.equal(runScript('scripts/osv-diff.mjs').status, 1);
    writeFileSync(head, '');
    assert.match(runScript('scripts/osv-diff.mjs', [base, head]).stderr, /NOT_RUN/);
  });
});
