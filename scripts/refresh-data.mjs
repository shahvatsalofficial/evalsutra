#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Scheduled data refresh. Live reads happen only here, from refresh-data.yml. Then opens one pull request.
import { spawnSync } from 'node:child_process';
import { REPO_ROOT, readJsonFile, readText, jsonText, writeOutputs, isMain } from './gen-lib.mjs';
import { registryUrl, refreshTool } from './compare-facts.mjs';
import { SCORECARD_API, compareScorecard, raiseFloor, recordResult, glanceLine } from './check-scorecard.mjs';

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

async function reachable(url) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'evalsutra-refresh' }, signal: AbortSignal.timeout(15000) });
    await res.body?.cancel();
    return res.ok || res.status === 403 || res.status === 429;
  } catch { return false; }
}

// A failed lookup keeps the old fact and its old date, so staleness stays visible.
export async function refreshCompare(data, { date, bench, getJson: load, reachable: up }) {
  const tools = [];
  for (const t of data.tools) {
    let registry = null;
    try { registry = await load(registryUrl(t.registry)); } catch (e) { console.log(`compare: ${t.id} registry skipped: ${e.message}`); }
    const ok = await up(t.source);
    let next;
    try { next = refreshTool(t, { registry, reachable: ok, bench, date }); } catch (e) {
      console.log(`compare: ${t.id} registry unreadable: ${e.message}`);
      next = refreshTool(t, { registry: null, reachable: ok, bench, date });
    }
    tools.push(next);
  }
  return { ...data, updated: date, tools };
}

const GLANCE = 'documents/evalsutra/19-security-glance.md';

// Raises the Scorecard floor after a better public score. A drop changes nothing and is reported.
export function scorecardOutputs(floor, page, result) {
  const problems = compareScorecard(floor, result);
  if (problems.length) throw new Error(problems.join('; '));
  const next = raiseFloor(floor, result);
  if (!next) return {};
  const line = /Public Scorecard \d+\.\d, read \d{4}-\d{2}-\d{2}; CI holds it as the floor/;
  if (!line.test(page)) throw new Error(`${GLANCE} has no Scorecard line`);
  return {
    '.github/scorecard-floor.json': jsonText(next),
    'tests/fixtures/scorecard-recorded.json': jsonText(recordResult(result)),
    [GLANCE]: page.replace(line, glanceLine(next))
  };
}

const JOBS = {
  async scorecard() {
    const floor = readJsonFile(REPO_ROOT, '.github/scorecard-floor.json');
    const outputs = scorecardOutputs(floor, readText(REPO_ROOT, GLANCE), await getJson(SCORECARD_API));
    if (!Object.keys(outputs).length) { console.log(`scorecard: floor ${floor.score} unchanged`); return; }
    writeOutputs(REPO_ROOT, outputs);
  },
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
  async compare(date) {
    node('scripts/run-benchmarks.mjs', '--check');
    const data = readJsonFile(REPO_ROOT, 'data/compare.json');
    const bench = readJsonFile(REPO_ROOT, 'benchmarks/results.json');
    const next = await refreshCompare(data, { date, bench, getJson, reachable });
    writeOutputs(REPO_ROOT, { 'data/compare.json': jsonText(next) });
    node('scripts/build-compare.mjs');
    node('scripts/build-aieo.mjs');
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
  // A pull request opened by GITHUB_TOKEN starts no workflows, so start CI on the branch.
  const ci = run('gh', ['workflow', 'run', 'ci.yml', '--repo', repo, '--ref', branch]);
  if (ci.status !== 0) console.log(`::warning::${job}: CI not started: ${(ci.stderr || '').trim()}`);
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
