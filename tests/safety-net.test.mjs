// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publishDecision, catchUpDecision, redMainDecision, revertMergeDecision, postPublishCheck } from '../scripts/safety-net.mjs';
import { allowAutomerge } from '../scripts/automerge-policy.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('OSC-14 publish decision fails closed unless gate is green and version is new', () => {
  assert.equal(publishDecision({ gate: 'failure', versionOnNpm: false }).publish, false);
  assert.equal(publishDecision({ gate: undefined, versionOnNpm: false }).publish, false);
  assert.equal(publishDecision({ gate: 'success', versionOnNpm: true }).publish, false);
  assert.equal(publishDecision({ gate: 'success', versionOnNpm: false }).publish, true);
  const red = spawnSync(process.execPath, [join(root, 'scripts/safety-net.mjs'), 'publish', '{"gate":"failure","versionOnNpm":false}'], { encoding: 'utf8' });
  assert.equal(red.status, 1);
  const green = spawnSync(process.execPath, [join(root, 'scripts/safety-net.mjs'), 'publish', '{"gate":"success","versionOnNpm":false}'], { encoding: 'utf8' });
  assert.equal(green.status, 0);
  const pairs = spawnSync(process.execPath, [join(root, 'scripts/safety-net.mjs'), 'publish', 'gate=success', 'versionOnNpm=false'], { encoding: 'utf8' });
  assert.equal(pairs.status, 0, pairs.stderr);
  const junk = spawnSync(process.execPath, [join(root, 'scripts/safety-net.mjs'), 'publish', '{bad'], { encoding: 'utf8' });
  assert.equal(junk.status, 1);
});

test('OSC-14 catch-up dispatch only when head has no gate result', () => {
  assert.equal(catchUpDecision({ hasGateResult: true }).dispatch, false);
  assert.equal(catchUpDecision({ hasGateResult: false }).dispatch, true);
});

test('OSC-14 red main: bot revert, human issue only, no duplicate, green closes', () => {
  const bot = redMainDecision({ gate: 'failure', actor: 'github-actions[bot]', existingIssue: false });
  assert.equal(bot.revertPr, true);
  assert.equal(bot.openIssue, true);
  const human = redMainDecision({ gate: 'failure', actor: 'shahvatsalofficial', existingIssue: false });
  assert.equal(human.revertPr, false);
  assert.equal(human.openIssue, true);
  const dup = redMainDecision({ gate: 'failure', actor: 'shahvatsalofficial', existingIssue: true });
  assert.equal(dup.openIssue, false);
  const green = redMainDecision({ gate: 'success', previousOpen: true });
  assert.equal(green.closeIssue, true);
  assert.equal(revertMergeDecision({ gate: 'success', branch: 'revert-red-main-abcdef0' }).merge, true);
  assert.equal(revertMergeDecision({ gate: 'failure', branch: 'revert-red-main-abcdef0' }).merge, false);
  assert.equal(revertMergeDecision({ gate: 'success', branch: 'main' }).merge, false);
});

test('OSC-14 maintaining docs, workflow_dispatch, and AUTOMERGE_ENABLED=false', () => {
  assert.equal(existsSync(join(root, 'docs/maintaining.md')), true);
  const md = readFileSync(join(root, 'docs/maintaining.md'), 'utf8');
  for (const name of ['scripts/safety-net.mjs', 'scripts/automerge-policy.mjs', 'AUTOMERGE_ENABLED']) {
    assert.equal(md.includes(name), true, name);
  }
  for (const file of ['ci.yml', 'pages.yml', 'release.yml']) {
    const yml = readFileSync(join(root, '.github/workflows', file), 'utf8');
    assert.match(yml, /workflow_dispatch:/);
  }
  const safety = readFileSync(join(root, '.github/workflows/safety-net.yml'), 'utf8');
  assert.equal(safety.includes('workflow_run'), false);
  const ci = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
  assert.equal(ci.includes('scripts/safety-net-live.mjs redmain'), true);
  const off = spawnSync(process.execPath, [join(root, 'scripts/automerge-policy.mjs'), '--decide'], { encoding: 'utf8', env: { ...process.env, PR_ACTOR: 'dependabot[bot]', UPDATE_TYPE: 'patch', DEP_TYPE: 'dev', PR_FILES: 'package.json', AUTOMERGE_ENABLED: 'false' } });
  assert.equal(off.stdout.trim(), 'deny');
  assert.equal(allowAutomerge({ actor: 'dependabot[bot]', updateType: 'patch', depType: 'dev', files: ['package.json'], checksGreen: true, automergeEnabled: false }), false);
  const clean = spawnSync(process.execPath, [join(root, 'scripts/check-safety-net.mjs')], { encoding: 'utf8', cwd: root });
  assert.equal(clean.status, 0, clean.stderr);
  const bad = spawnSync(process.execPath, [join(root, 'scripts/check-safety-net.mjs')], { encoding: 'utf8', cwd: root, env: { ...process.env, EVALSUTRA_ROOT: join(root, 'tests/fixtures') } });
  assert.equal(bad.status, 1);
});

test('OSC-14 post-publish planted-bad and clean fixtures', () => {
  assert.equal(postPublishCheck({ installed: true, demoExit: 0, verifyExit: 0 }).ok, true);
  assert.equal(postPublishCheck({ installed: false, demoExit: 0, verifyExit: 0 }).ok, false);
  const clean = spawnSync(process.execPath, [join(root, 'scripts/safety-net.mjs'), 'postpublish', '{"installed":true,"demoExit":0,"verifyExit":0}'], { encoding: 'utf8' });
  assert.equal(clean.status, 0);
  const bad = spawnSync(process.execPath, [join(root, 'scripts/safety-net.mjs'), 'postpublish', '{"installed":true,"demoExit":2,"verifyExit":0}'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
});
