#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Builds the benchmarks Markdown page from benchmarks/results.json only.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');

export function renderBenchmarksPage(data) {
  const weak = [];
  if (data.falsePass > 0) weak.push(`False pass count is ${data.falsePass}.`);
  if (data.falseFail > 0) weak.push(`False fail count is ${data.falseFail}.`);
  if (data.reviewRate > 0) weak.push(`Review rate is ${data.reviewRate}.`);
  if (data.correct < data.cases) weak.push(`Correct count ${data.correct} is below cases ${data.cases}.`);
  if (!weak.length) weak.push('On this known-answer table the grader matched every listed row. That table is finite. It does not prove live agents, live IDEs, or other products.');
  return `# Benchmarks

These numbers come only from \`benchmarks/results.json\`. They are not typed by hand.

## Counts

| Field | Value |
|---|---|
| Version | ${data.version} |
| Date | ${data.date} |
| Seed | ${data.seed} |
| Cases | ${data.cases} |
| Correct | ${data.correct} |
| False pass | ${data.falsePass} |
| False fail | ${data.falseFail} |
| Review rate | ${data.reviewRate} |

## Chart

Correct ${data.correct} of ${data.cases}. False pass ${data.falsePass}. False fail ${data.falseFail}.

## Method

The run grades the self-audit known-answer table twice with a fixed date and seed. Two runs must give the same counts on Windows and Linux. Timing is report only.

Reproduce: \`node scripts/run-benchmarks.mjs --check\`.

## Where we are weak

${weak.map(w => `- ${w}`).join('\n')}

This page does not rank EvalSutra against other tools. See [Compare](18-compare.md).
`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = JSON.parse(readFileSync(join(ROOT, 'benchmarks/results.json'), 'utf8'));
  const md = renderBenchmarksPage(data);
  const path = join(ROOT, 'documents/evalsutra/25-benchmarks.md');
  if (check) {
    if (!existsSync(path) || readFileSync(path, 'utf8').replace(/\r\n/g, '\n') !== md) {
      console.error('stale documents/evalsutra/25-benchmarks.md. Run: node scripts/build-benchmarks.mjs');
      process.exit(1);
    }
    console.log('benchmarks page ok');
  } else {
    writeFileSync(path, md);
    console.log('wrote documents/evalsutra/25-benchmarks.md');
  }
}
