#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Live safety-net actions. Runs on main, on a schedule, or by hand. Never unpublish. Never force push.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catchUpDecision, redMainDecision, postPublishCheck, revertMergeDecision } from './safety-net.mjs';
import { runNpm } from './npm-cli.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = process.env.GITHUB_REPOSITORY || 'shahvatsalofficial/evalsutra';
const mode = process.argv[2];
const SHA = /^[0-9a-f]{40}$/;

function gh(args) {
  return spawnSync('gh', args, { encoding: 'utf8', env: process.env, maxBuffer: 16 * 1024 * 1024 });
}

function ghOk(args) {
  const r = gh(args);
  if (r.status !== 0) throw new Error((r.stderr || r.stdout || `gh ${args[0]} failed`).trim());
  return r.stdout;
}

function api(path) {
  return JSON.parse(ghOk(['api', path]));
}

function git(args) {
  return spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
}

function gitOk(args) {
  const r = git(args);
  if (r.status !== 0) throw new Error((r.stderr || `git ${args[0]} failed`).trim());
  return r.stdout;
}

function gateRun(sha) {
  const body = api(`repos/${repo}/commits/${sha}/check-runs?check_name=CI%20gate&filter=latest`);
  return (body.check_runs || []).find(c => c.name === 'CI gate') || null;
}

function issueByTitle(title) {
  const issues = JSON.parse(ghOk(['issue', 'list', '--repo', repo, '--state', 'all', '--search', `"${title}" in:title`, '--json', 'number,title,state', '--limit', '20']) || '[]');
  return issues.find(i => i.title === title && i.state === 'OPEN') || issues.find(i => i.title === title) || null;
}

function openIssue(title, body) {
  const existing = issueByTitle(title);
  if (existing && existing.state === 'OPEN') return existing.number;
  if (existing) {
    ghOk(['issue', 'reopen', String(existing.number), '--repo', repo]);
    ghOk(['issue', 'comment', String(existing.number), '--repo', repo, '--body', body]);
    return existing.number;
  }
  const url = ghOk(['issue', 'create', '--repo', repo, '--title', title, '--body', body]).trim();
  return Number(url.split('/').pop());
}

function closeIssue(title, body) {
  const existing = issueByTitle(title);
  if (!existing || existing.state !== 'OPEN') return;
  ghOk(['issue', 'comment', String(existing.number), '--repo', repo, '--body', body]);
  ghOk(['issue', 'close', String(existing.number), '--repo', repo]);
}

function dispatch(workflow, ref, extra = []) {
  ghOk(['workflow', 'run', workflow, '--repo', repo, '--ref', ref, ...extra]);
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

if (mode === 'catchup') {
  const sha = api(`repos/${repo}/commits/main`).sha;
  if (!SHA.test(sha)) throw new Error('main head sha is invalid');
  const gate = gateRun(sha);
  const running = JSON.parse(ghOk(['run', 'list', '--repo', repo, '--workflow', 'ci.yml', '--branch', 'main', '--commit', sha, '--json', 'status', '--limit', '5']) || '[]')
    .some(r => r.status !== 'completed');
  const decision = catchUpDecision({ hasGateResult: Boolean(gate) || running });
  console.log(JSON.stringify({ sha, ...decision }));
  if (!decision.dispatch) process.exit(0);
  dispatch('ci.yml', 'main');
  dispatch('pages.yml', 'main');
  const tags = api(`repos/${repo}/tags?per_page=100`);
  const tag = (Array.isArray(tags) ? tags : []).find(t => t.commit?.sha === sha && /^v\d+\.\d+\.\d+$/.test(t.name))?.name;
  if (tag && gh(['release', 'view', tag, '--repo', repo]).status !== 0) {
    dispatch('release.yml', tag, ['-f', `tag=${tag}`]);
  }
  process.exit(0);
}

if (mode === 'redmain') {
  const head = api(`repos/${repo}/commits/main`);
  const sha = process.env.HEAD_SHA || head.sha;
  if (!SHA.test(sha)) throw new Error('head sha is invalid');
  if (sha !== head.sha) {
    console.log(JSON.stringify({ sha, skip: true, reason: 'main has moved on' }));
    process.exit(0);
  }
  const actor = head.author?.login || '';
  const gate = process.env.GATE_RESULT || gateRun(sha)?.conclusion || '';
  if (gate !== 'success' && gate !== 'failure') {
    console.log(JSON.stringify({ sha, actor, gate, skip: true, reason: 'CI gate result missing' }));
    process.exit(0);
  }
  const title = 'Main CI gate is red';
  const existing = issueByTitle(title);
  const open = Boolean(existing && existing.state === 'OPEN');
  const decision = redMainDecision({ gate, actor, existingIssue: open, previousOpen: open });
  console.log(JSON.stringify({ sha, actor, gate, ...decision }));
  if (decision.closeIssue) {
    closeIssue(title, `CI gate on main is green again at ${sha}.`);
    process.exit(0);
  }
  let issue = open ? existing.number : null;
  if (decision.openIssue) {
    issue = openIssue(title, `CI gate failed on main at ${sha}. Commit author: ${actor || 'unknown'}. Never force push. Human commits are not reverted by script.`);
  }
  if (decision.revertPr) {
    const branch = `revert-red-main-${sha.slice(0, 7)}`;
    const prs = JSON.parse(ghOk(['pr', 'list', '--repo', repo, '--head', branch, '--state', 'all', '--json', 'number,state,headRefOid']) || '[]');
    const pr = prs[0];
    if (pr) {
      if (pr.state === 'OPEN') {
        const revertGate = gateRun(pr.headRefOid)?.conclusion || '';
        const merge = revertMergeDecision({ gate: revertGate, branch });
        console.log(JSON.stringify({ pr: pr.number, revertGate, ...merge }));
        if (merge.merge) ghOk(['pr', 'merge', String(pr.number), '--repo', repo, '--squash', '--match-head-commit', pr.headRefOid]);
      }
      process.exit(0);
    }
    const remote = gh(['api', `repos/${repo}/git/ref/heads/${branch}`]);
    if (remote.status !== 0) {
      gitOk(['checkout', '-B', branch, sha]);
      gitOk(['-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'revert', '--no-edit', sha]);
      gitOk(['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', 'push', 'origin', `refs/heads/${branch}:refs/heads/${branch}`]);
    }
    dispatch('ci.yml', branch);
    const created = gh(['pr', 'create', '--repo', repo, '--title', `fix: revert red main ${sha.slice(0, 7)}`, '--body', `Bot merge ${sha} turned main red. This revert merges only when CI gate is green on it. Never force push.`, '--head', branch, '--base', 'main']);
    if (created.status !== 0 && issue) {
      ghOk(['issue', 'comment', String(issue), '--repo', repo, '--body', `Revert branch \`${branch}\` is pushed. Open the pull request here: https://github.com/${repo}/compare/main...${branch}?expand=1`]);
    }
  }
  process.exit(0);
}

if (mode === 'postpublish') {
  const dir = mkdtempSync(join(tmpdir(), 'es-postpub-'));
  let version = process.env.PUBLISH_VERSION || '';
  let installed = false;
  let demoExit = 1;
  let verifyExit = 1;
  try {
    writeFileSync(join(dir, 'package.json'), '{"name":"postpublish-check","private":true}\n');
    let last = '';
    for (let i = 0; i < 4; i++) {
      try {
        if (!version) version = String(runNpm(['view', 'evalsutra@latest', 'version'], dir) || '').trim();
        if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('published version is invalid');
        runNpm(['install', '--ignore-scripts', '--no-fund', '--no-audit', `evalsutra@${version}`], dir);
        installed = true;
        break;
      } catch (e) {
        last = String(e.message || e);
        if (i < 3) sleep(20000);
      }
    }
    if (!installed) console.error(last);
    else {
      const bin = join(dir, 'node_modules', 'evalsutra', 'packages', 'cli', 'evalsutra.mjs');
      demoExit = spawnSync(process.execPath, [bin, 'demo'], { cwd: dir, encoding: 'utf8', timeout: 120000 }).status ?? 1;
      verifyExit = spawnSync(process.execPath, [bin, 'verify-install'], { cwd: dir, encoding: 'utf8', timeout: 120000 }).status ?? 1;
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const result = postPublishCheck({ installed, demoExit, verifyExit });
  console.log(JSON.stringify({ version, ...result }));
  const title = 'Post-publish install check failed';
  if (!result.ok) {
    const v = /^\d+\.\d+\.\d+$/.test(version) ? version : 'VERSION';
    openIssue(title, `Install check failed for evalsutra@${v}: ${result.reason}.\n\nDeprecate, do not unpublish:\n\n\`\`\`\nnpm deprecate evalsutra@${v} "failed post-publish install check"\n\`\`\`\n`);
  } else {
    closeIssue(title, `Post-publish install check is clean for evalsutra@${version}.`);
  }
  process.exit(0);
}

console.error('usage: node scripts/safety-net-live.mjs catchup|redmain|postpublish');
process.exit(1);
