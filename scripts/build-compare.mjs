#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Generate compare Markdown and CSV from data/compare.json. --check fails on drift.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(ROOT, 'data/compare.json'), 'utf8'));

export function compareRows(src = data) {
  return (src.tools ?? []).filter(t => t.id !== 'evalsutra');
}

export function renderCompareMarkdown(src = data) {
  const rows = compareRows(src).map(t => {
    const them = t.betterAt || 'their documented strengths';
    return `| ${t.name} | ${them} | offline, keyless replay on recorded evidence |`;
  });
  return [
    '# How we compare',
    '',
    'EvalSutra is an offline evidence gate. Other tools often run live agents or host dashboards. Use them together when you need both.',
    '',
    '| Tool | Choose them if | Choose EvalSutra if |',
    '|---|---|---|',
    ...rows,
    '',
    `EvalSutra can import some recorded traces (\`evalsutra import\`). It does not replace a live runner. Numbers on this page are product facts from \`data/compare.json\`, dated ${src.updated}, not a speed benchmark. Download: \`data/compare.json\` and \`data/compare.csv\`. Known-answer grader counts live on the [benchmarks](25-benchmarks.md) page.`,
    '',
    'Rival tools win on live runs and hosted dashboards. EvalSutra wins on offline, keyless replay and honest inconclusive results.',
    ''
  ].join('\n');
}

export function renderReadmeTable(src = data) {
  const rows = compareRows(src).map(t => `| ${t.name} | ${t.betterAt || 'their documented strengths'} | offline, keyless replay on recorded evidence |`);
  return ['| Tool | Use it when | Use EvalSutra when |', '|---|---|---|', ...rows].join('\n');
}

export function renderCompareCsv(src = data) {
  const header = 'id,name,offline,keyless,license,runsLiveAgent,hostedDashboard,betterAt,source,date';
  const lines = (src.tools ?? []).map(t => [
    t.id, t.name, t.offline, t.keyless, t.license, t.runsLiveAgent, t.hostedDashboard,
    JSON.stringify(t.betterAt ?? ''), JSON.stringify(t.source ?? ''), t.date
  ].join(','));
  return [header, ...lines, ''].join('\n');
}

const check = process.argv.includes('--check');
const md = renderCompareMarkdown();
const csv = renderCompareCsv();
if (check) {
  const page = readFileSync(join(ROOT, 'documents/evalsutra/18-compare.md'), 'utf8').replace(/\r\n/g, '\n');
  const fileCsv = readFileSync(join(ROOT, 'data/compare.csv'), 'utf8').replace(/\r\n/g, '\n');
  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8').replace(/\r\n/g, '\n');
  const errors = [];
  if (page !== md) errors.push('documents/evalsutra/18-compare.md drifted from data/compare.json');
  if (fileCsv !== csv) errors.push('data/compare.csv drifted from data/compare.json');
  if (!readme.includes(renderReadmeTable())) errors.push('README.md compare table drifted from data/compare.json');
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log(`compare build ok: ${compareRows().length} rivals`);
} else {
  writeFileSync(join(ROOT, 'documents/evalsutra/18-compare.md'), md);
  writeFileSync(join(ROOT, 'data/compare.csv'), csv);
  console.log(`wrote compare page and csv for ${compareRows().length} rivals`);
}
