#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Scheduled data refresh. Live reads happen only here, from refresh-data.yml. Then opens one pull request.
import { spawnSync } from 'node:child_process';
import { REPO_ROOT, readJsonFile, jsonText, writeOutputs, isMain } from './gen-lib.mjs';

const repo = process.env.GITHUB_REPOSITORY || 'shahvatsalofficial/evalsutra';

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...opts });
}
function ok(cmd, args) {
  const r = run(cmd, args);
  if (r.status !== 0) throw new Error((r.stderr || r.stdout || `${cmd} failed`).trim());
  return r.stdout;
}
const node = (...args) => ok(process.execPath, args);

async function getJson(url) {
  const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'evalsutra-refresh' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

export function addSnapshot(growth, snap) {
  const snapshots = growth.snapshots.filter(s => s.date !== snap.date);
  snapshots.push(snap);
  return { ...growth, snapshots: snapshots.slice(-52) };
}

export function refreshTrending(trending, date, counts) {
  const topics = trending.topics.map(t => ({ ...t, activity: Number.isInteger(counts[t.id]) ? counts[t.id] : t.activity ?? null }));
  topics.sort((a, b) => (b.activity ?? -1) - (a.activity ?? -1) || a.id.localeCompare(b.id, 'en'));
  return { ...trending, refreshed: date, topics };
}

function trendingCounts(trending, date) {
  const since = new Date(Date.parse(date) - 30 * 86400000).toISOString().slice(0, 10);
  const counts = {};
  for (const t of trending.topics) {
    const q = encodeURIComponent(`"${t.query}" in:title is:issue created:>${since}`);
    const r = run('gh', ['api', `search/issues?q=${q}&per_page=1`]);
    if (r.status === 0) counts[t.id] = JSON.parse(r.stdout).total_count;
  }
  return counts;
}

const JOBS = {
  async growth(date) {
    const growth = readJsonFile(REPO_ROOT, 'data/growth.json');
    const info = JSON.parse(ok('gh', ['api', `repos/${repo}`]));
    const clones = run('gh', ['api', `repos/${repo}/traffic/clones`]);
    const npm = await getJson('https://api.npmjs.org/downloads/point/last-week/evalsutra');
    const snap = { date, stars: info.stargazers_count, forks: info.forks_count, clones: clones.status === 0 ? JSON.parse(clones.stdout).count : null, downloads: npm.downloads };
    writeOutputs(REPO_ROOT, { 'data/growth.json': jsonText(addSnapshot(growth, snap)) });
    node('scripts/build-launch.mjs');
  },
  async trending(date) {
    const trending = readJsonFile(REPO_ROOT, 'data/trending.json');
    writeOutputs(REPO_ROOT, { 'data/trending.json': jsonText(refreshTrending(trending, date, trendingCounts(trending, date))) });
    node('scripts/build-launch.mjs');
  },
  async visibility(date) {
    const vis = readJsonFile(REPO_ROOT, 'data/ai-visibility.json');
    writeOutputs(REPO_ROOT, { 'data/ai-visibility.json': jsonText({ ...vis, date }) });
    node('scripts/build-aieo.mjs');
  }
};

function openPullRequest(job, date) {
  if (!ok('git', ['status', '--porcelain']).trim()) { console.log(`${job}: nothing changed`); return; }
  const branch = `refresh/${job}-${date}`;
  ok('git', ['checkout', '-B', branch]);
  ok('git', ['add', '-A']);
  ok('git', ['-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-s', '-m', `chore(data): refresh ${job} data for ${date}`]);
  ok('git', ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', 'push', 'origin', `refs/heads/${branch}:refs/heads/${branch}`]);
  const created = run('gh', ['pr', 'create', '--repo', repo, '--head', branch, '--base', 'main', '--title', `chore(data): refresh ${job} data for ${date}`, '--body', `Scheduled refresh of ${job} data. Merge only when CI gate is green.`]);
  if (created.status !== 0) {
    console.log(`::warning::${job}: branch ${branch} pushed, pull request not created: ${(created.stderr || '').trim()}`);
    return;
  }
  console.log(created.stdout.trim());
}

if (isMain(import.meta.url)) {
  const job = process.argv[2];
  if (!Object.hasOwn(JOBS, job)) { console.error(`usage: node scripts/refresh-data.mjs ${Object.keys(JOBS).join('|')}`); process.exit(1); }
  const date = new Date().toISOString().slice(0, 10);
  await JOBS[job](date);
  node('scripts/build-reference.mjs');
  node('scripts/build-docs.mjs');
  if (process.argv.includes('--pr')) openPullRequest(job, date);
}
