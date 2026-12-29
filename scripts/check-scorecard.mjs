#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fails when an OpenSSF Scorecard result is below the committed floor.
//   --result <file>  deterministic check of a recorded API response (pull requests)
//   --live           reads the public API (scheduled report-only workflow)
//   --base <file>    fails when the committed floor is lower than an earlier floor
// A missing or inconclusive value is NOT_RUN, never a pass.
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SCORECARD_API = 'https://api.securityscorecards.dev/projects/github.com/shahvatsalofficial/evalsutra';
const MAX_BYTES = 1_000_000;
const CHECK_NAME = /^[A-Za-z][A-Za-z0-9-]{0,63}$/;

const validScore = n => Number.isFinite(n) && n >= 0 && n <= 10;
const validFloor = f => validScore(f?.score) && f.checks && typeof f.checks === 'object' && !Array.isArray(f.checks);

export function compareScorecard(floor, result) {
  if (!Number.isFinite(floor?.score) || !floor.checks) return ['NOT_RUN: floor file has no score or checks'];
  if (!Number.isFinite(result?.score) || !Array.isArray(result?.checks)) return ['NOT_RUN: result has no score or checks'];
  const problems = [];
  if (result.score < floor.score) problems.push(`DROP: aggregate ${result.score} is below floor ${floor.score}`);
  for (const [name, min] of Object.entries(floor.checks)) {
    const score = result.checks.find(c => c?.name === name)?.score;
    if (!Number.isFinite(score) || score < 0) problems.push(`NOT_RUN: ${name} has no conclusive score`);
    else if (score < min) problems.push(`DROP: ${name} ${score} is below floor ${min}`);
  }
  return problems;
}

// A floor may only stay or rise. Removing a check counts as lowering it.
export function compareFloors(base, next) {
  if (!validFloor(base) || !validFloor(next)) return ['NOT_RUN: floor file has no score or checks'];
  const problems = [];
  if (next.score < base.score) problems.push(`LOWERED: aggregate floor ${next.score} is below ${base.score}`);
  if (Number.isFinite(base.target) && !(next.target >= base.target)) problems.push(`LOWERED: target is below ${base.target}`);
  for (const [name, min] of Object.entries(base.checks)) {
    const now = Object.hasOwn(next.checks, name) ? next.checks[name] : undefined;
    if (!validScore(now)) problems.push(`LOWERED: ${name} floor was removed`);
    else if (now < min) problems.push(`LOWERED: ${name} floor ${now} is below ${min}`);
  }
  return problems;
}

// Returns the raised floor, or null when nothing improved or any value dropped.
export function raiseFloor(floor, result) {
  if (!validFloor(floor) || !validScore(result?.score) || compareScorecard(floor, result).length) return null;
  const checks = { ...floor.checks };
  let raised = result.score > floor.score;
  for (const c of result.checks) {
    if (!CHECK_NAME.test(String(c?.name)) || !validScore(c.score)) continue;
    if (!Object.hasOwn(checks, c.name) || c.score > checks[c.name]) { checks[c.name] = c.score; raised = true; }
  }
  if (!raised) return null;
  const sorted = Object.fromEntries(Object.keys(checks).sort().map(k => [k, checks[k]]));
  const readAt = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(String(result.date)) ? result.date : floor.readAt;
  const commit = /^[0-9a-f]{40}$/.test(String(result.repo?.commit)) ? result.repo.commit : floor.commit;
  return { ...floor, readAt, commit, score: result.score, checks: sorted };
}

export function recordResult(result) {
  return {
    date: result.date,
    repo: { name: result.repo?.name, commit: result.repo?.commit },
    score: result.score,
    checks: result.checks.map(c => ({ name: c.name, score: c.score }))
  };
}

export function glanceLine(floor) {
  return `Public Scorecard ${floor.score.toFixed(1)}, read ${String(floor.readAt).slice(0, 10)}; CI holds it as the floor`;
}

function parse(text) {
  if (text.length > MAX_BYTES) throw new Error('result is larger than 1 MB');
  return JSON.parse(text);
}

export async function main(argv, { log = console.log, fetchImpl = globalThis.fetch } = {}) {
  const value = flag => { const at = argv.indexOf(flag); return at >= 0 ? argv[at + 1] : undefined; };
  try {
    const floor = parse(readFileSync(resolve(value('--floor') ?? join(ROOT, '.github/scorecard-floor.json')), 'utf8'));
    if (argv.includes('--base')) {
      if (!value('--base')) throw new Error('pass --base <file>');
      const lowered = compareFloors(parse(readFileSync(resolve(value('--base')), 'utf8')), floor);
      if (lowered.length) { log(lowered.join('\n')); return 1; }
      log(`scorecard floor kept or raised: ${floor.score}`);
      return 0;
    }
    let text;
    if (argv.includes('--live')) {
      const res = await fetchImpl(SCORECARD_API, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`Scorecard API HTTP ${res.status}`);
      text = await res.text();
    } else {
      if (!value('--result')) throw new Error('pass --result <file> or --live');
      text = readFileSync(resolve(value('--result')), 'utf8');
    }
    const result = parse(text);
    const problems = compareScorecard(floor, result);
    if (problems.length) { log(problems.join('\n')); return 1; }
    log(`scorecard ok: ${result.score} (floor ${floor.score}${Number.isFinite(floor.target) ? `, target ${floor.target}` : ''}), ${Object.keys(floor.checks).length} checks at or above floor`);
    return 0;
  } catch (err) {
    log(`NOT_RUN: ${err.message}`);
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
