#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fails when an OpenSSF Scorecard result is below the committed floor.
//   --result <file>  deterministic check of a recorded API response (pull requests)
//   --live           reads the public API (scheduled report-only workflow)
// A missing or inconclusive value is NOT_RUN, never a pass.
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://api.securityscorecards.dev/projects/github.com/shahvatsalofficial/evalsutra';
const MAX_BYTES = 1_000_000;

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

function parse(text) {
  if (text.length > MAX_BYTES) throw new Error('result is larger than 1 MB');
  return JSON.parse(text);
}

export async function main(argv, { log = console.log, fetchImpl = globalThis.fetch } = {}) {
  const value = flag => { const at = argv.indexOf(flag); return at >= 0 ? argv[at + 1] : undefined; };
  try {
    const floor = parse(readFileSync(resolve(value('--floor') ?? join(ROOT, '.github/scorecard-floor.json')), 'utf8'));
    let text;
    if (argv.includes('--live')) {
      const res = await fetchImpl(API, { signal: AbortSignal.timeout(20_000) });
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
