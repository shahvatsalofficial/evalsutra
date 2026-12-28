#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Live safety-net actions. Scheduled or manual only. Never unpublish. Never force push.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catchUpDecision, redMainDecision, postPublishCheck } from './safety-net.mjs';
import { runNpm } from './npm-cli.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = process.env.GITHUB_REPOSITORY || 'shahvatsalofficial/evalsutra';
const mode = process.argv[2];

function gh(args) {
  return spawnSync('gh', args, { encoding: 'utf8', env: process.env });
}

function issueByTitle(title) {
  const listed = gh(['issue', 'list', '--search', `${title} in:title`, '--json', 'number,title,state', '--limit', '20']);
  if (listed.status !== 0) throw new Error(listed.stderr || 'gh issue list failed');
  const issues = JSON.parse(listed.stdout || '[]');
  return issues.find(i => i.title === title) || null;
}

function openIssue(title, body) {
  const existing = issueByTitle(title);
  if (existing) {
    if (existing.state === 'CLOSED') gh(['issue', 'reopen', String(existing.number)]);
    gh(['issue', 'comment', String(existing.number), '--body', body]);
    return existing.number;
  }
  const created = gh(['issue', 'create', '--title', title, '--body', body]);
  if (created.status !== 0) throw new Error(created.stderr || 'gh issue create failed');
  return created.stdout.trim();
}

function closeIssue(title, body) {
  const existing = issueByTitle(title);
  if (!existing || existing.state === 'CLOSED') return;
  gh(['issue', 'comment', String(existing.number), '--body', body]);
  gh(['issue', 'close', String(existing.number)]);
}

if (mode === 'catchup') {
  const sha = process.env.MAIN_SHA || gh(['api', `repos/${repo}/commits/main`, '--jq', '.sha']).stdout.trim();
  const runs = gh(['api', `repos/${repo}/commits/${sha}/check-runs`, '--jq', '.check_runs']);
  let hasGateResult = false;
  try {
    const checks = JSON.parse(runs.stdout || '[]');
    hasGateResult = (Array.isArray(checks) ? checks : []).some(c => c.name === 'CI gate' && c.conclusion);
  } catch { hasGateResult = false; }
  const decision = catchUpDecision({ hasGateResult });
  console.log(JSON.stringify({ sha, ...decision }));
  if (!decision.dispatch) process.exit(0);
  for (const wf of ['ci.yml', 'pages.yml']) {
    const d = gh(['workflow', 'run', wf, '--ref', 'main']);
    if (d.status !== 0) {
      console.error(d.stderr || `dispatch ${wf} failed`);
      process.exit(1);
    }
  }
  const tagged = spawnSync('git', ['describe', '--tags', '--exact-match', sha], { encoding: 'utf8', cwd: ROOT });
  const tag = String(tagged.stdout || '').trim();
  if (tagged.status === 0 && /^v\d/.test(tag)) {
    const d = gh(['workflow', 'run', 'release.yml', '--ref', tag, '-f', `tag=${tag}`]);
    if (d.status !== 0) {
      console.error(d.stderr || 'dispatch release.yml failed');
      process.exit(1);
    }
  }
  process.exit(0);
}

if (mode === 'redmain') {
  const gate = process.env.GATE_RESULT || '';
  const actor = process.env.HEAD_ACTOR || '';
  const sha = process.env.HEAD_SHA || '';
  const title = 'Main CI gate is red';
  const existing = issueByTitle(title);
  const decision = redMainDecision({
    gate: gate === 'success' ? 'success' : 'failure',
    actor,
    existingIssue: Boolean(existing && existing.state === 'OPEN'),
    previousOpen: Boolean(existing && existing.state === 'OPEN')
  });
  console.log(JSON.stringify({ sha, actor, gate, ...decision }));
  if (decision.closeIssue) {
    closeIssue(title, 'CI gate on main is green again.');
    process.exit(0);
  }
  if (decision.openIssue) {
    openIssue(title, `CI gate failed on main at ${sha}. Actor: ${actor}. Never force push. Human commits are not reverted by script.`);
  }
  if (decision.revertPr && sha) {
    const branch = `revert-red-main-${sha.slice(0, 7)}`;
    const listed = gh(['pr', 'list', '--head', branch, '--json', 'number']);
    const prs = JSON.parse(listed.stdout || '[]');
    if (!prs.length) {
      spawnSync('git', ['fetch', 'origin', 'main'], { cwd: ROOT, encoding: 'utf8' });
      spawnSync('git', ['checkout', '-B', branch, 'origin/main'], { cwd: ROOT, encoding: 'utf8' });
      const rev = spawnSync('git', ['revert', '--no-edit', sha], { cwd: ROOT, encoding: 'utf8' });
      if (rev.status !== 0) {
        console.error(rev.stderr || 'revert failed');
        process.exit(1);
      }
      spawnSync('git', ['push', 'origin', branch], { cwd: ROOT, encoding: 'utf8' });
      gh(['pr', 'create', '--title', `revert: red main ${sha.slice(0, 7)}`, '--body', 'Bot merge turned main red. Merge only when CI gate is green. Never force push.', '--head', branch, '--base', 'main']);
    }
  }
  process.exit(0);
}

if (mode === 'postpublish') {
  const version = process.env.PUBLISH_VERSION || '';
  const dir = mkdtempSync(join(tmpdir(), 'es-postpub-'));
  let installed = false;
  let demoExit = 1;
  let verifyExit = 1;
  try {
    writeFileSync(join(dir, 'package.json'), '{"name":"postpublish-check","private":true}\n');
    let last = '';
    for (let i = 0; i < 3; i++) {
      try {
        runNpm(['install', '--no-fund', '--no-audit', `evalsutra@${version || 'latest'}`], dir);
        installed = true;
        break;
      } catch (e) {
        last = String(e.message || e);
      }
    }
    if (!installed) console.error(last);
    const bin = join(dir, 'node_modules', 'evalsutra', 'packages', 'cli', 'evalsutra.mjs');
    const demo = spawnSync(process.execPath, [bin, 'demo'], { cwd: dir, encoding: 'utf8' });
    demoExit = demo.status ?? 1;
    const verify = spawnSync(process.execPath, [bin, 'verify-install'], { cwd: dir, encoding: 'utf8' });
    verifyExit = verify.status ?? 1;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const result = postPublishCheck({ installed, demoExit, verifyExit });
  console.log(JSON.stringify(result));
  if (!result.ok) {
    const title = 'Post-publish install check failed';
    openIssue(title, `Install check failed for evalsutra@${version || 'latest'}: ${result.reason}.\n\nDeprecate, do not unpublish:\n\n\`\`\`\nnpm deprecate evalsutra@${version || 'VERSION'} "failed post-publish install check"\n\`\`\`\n`);
  } else {
    closeIssue('Post-publish install check failed', 'Post-publish install check is clean.');
  }
  process.exit(0);
}

console.error('usage: node scripts/safety-net-live.mjs catchup|redmain|postpublish');
process.exit(1);
