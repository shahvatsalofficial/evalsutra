#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-157: generate the README table, the compare page and the downloads from data/compare.json.
import { REPO_ROOT, readText, readJsonFile, jsonText, replaceBlock, runGenerator, isMain, xml } from './gen-lib.mjs';
import { FACTS, benchmarkFact } from './compare-facts.mjs';

const REPO = 'https://github.com/shahvatsalofficial/evalsutra';
const LABELS = { benchmark: 'Benchmark result', license: 'Licence', installSize: 'Package size', offline: 'Offline by default', lastRelease: 'Last release', os: 'Supported OS', features: 'Features' };

export function syncCompare(data, bench) {
  return { ...data, tools: data.tools.map(t => ({ ...t, facts: { ...t.facts, benchmark: benchmarkFact(t, bench, t.facts.benchmark?.date || bench.date) } })) };
}

export const rivals = data => data.tools.filter(t => t.id !== 'evalsutra');
export const self = data => data.tools.find(t => t.id === 'evalsutra');

export function sizeText(bytes) {
  if (!Number.isFinite(bytes)) return 'not stated';
  return bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.round(bytes / 1e3)} KB`;
}

export function factText(data, key, value) {
  if (key === 'installSize') return sizeText(value);
  if (key === 'offline') return value ? 'yes' : 'no';
  if (key === 'benchmark') return String(value).replace(' known-answer cases correct', '');
  if (key === 'features') return value.map(f => data.features[f] || f).join(', ');
  return String(value);
}

export function rivalWins(data, tool) {
  const mine = new Set(self(data).facts.features.value);
  return tool.facts.features.value.filter(f => !mine.has(f)).map(f => data.features[f] || f);
}

const cell = s => String(s).replace(/\|/g, '/');
const sourceLink = s => (s.startsWith('https://') ? `[source](${s})` : `[${s}](${REPO}/blob/main/${s})`);

export function renderReadmeTable(data) {
  const rows = rivals(data).map(t => `| ${t.name} | ${cell(t.chooseIf)} | ${t.facts.license.value} | ${factText(data, 'offline', t.facts.offline.value)} | ${t.facts.lastRelease.value} |`);
  const me = self(data);
  return [
    '## How we compare', '',
    `Choose EvalSutra if ${data.chooseUs}. EvalSutra: ${me.facts.license.value}, offline by default ${factText(data, 'offline', me.facts.offline.value)}, ${me.facts.benchmark.value}.`, '',
    '| Tool | Choose them if | Licence | Offline by default | Last release |', '|---|---|---|---|---|', ...rows, '',
    `Facts from \`data/compare.json\`, updated ${data.updated}. Full table, sources and downloads: [compare page](https://shahvatsalofficial.github.io/evalsutra/compare/).`
  ].join('\n');
}

export function renderCompareMarkdown(data) {
  const me = self(data);
  const cols = FACTS.filter(k => k !== 'features');
  const full = data.tools.map(t => `| ${t.name} | ${cols.map(k => cell(factText(data, k, t.facts[k].value))).join(' | ')} |`);
  const feats = data.tools.map(t => `| ${t.name} | ${cell(factText(data, 'features', t.facts.features.value))} |`);
  const wins = rivals(data).map(t => `| ${t.name} | ${cell(rivalWins(data, t).join(', ') || 'none listed')} | ${cell(t.chooseIf)} |`);
  const sources = data.tools.flatMap(t => FACTS.map(k => `| ${t.name} | ${LABELS[k]} | ${sourceLink(t.facts[k].source)} | ${t.facts[k].date} |`));
  return [
    '# How we compare', '',
    'EvalSutra is an offline evidence gate. Other tools often run live agents or host dashboards. Use them together when you need both.', '',
    `Choose EvalSutra if ${data.chooseUs}. Benchmark result: ${me.facts.benchmark.value}.`, '',
    '<!--@compare-->', '',
    '## Where other tools win', '',
    '| Tool | Has and EvalSutra does not | Choose them if |', '|---|---|---|', ...wins, '',
    '## All facts', '',
    `| Tool | ${cols.map(k => LABELS[k]).join(' | ')} |`, `|---|${cols.map(() => '---|').join('')}`, ...full, '',
    data.note, '',
    '## Features', '',
    '| Tool | Features |', '|---|---|', ...feats, '',
    '## Download the data', '',
    `- [compare.json](assets/compare.json)`,
    `- [compare.csv](assets/compare.csv)`, '',
    '## How to reproduce', '',
    '> The EvalSutra benchmark result comes from `benchmarks/results.json`. Run `node scripts/run-benchmarks.mjs --check` to recompute it, and `node scripts/build-compare.mjs --check` to confirm this page matches `data/compare.json`. See the [benchmarks](25-benchmarks.md) page for the method.', '',
    '## Sources and dates', '',
    `Updated ${data.updated}. A scheduled workflow refreshes these facts and opens a pull request. CI fails when a fact is more than ${data.maxAgeDays} days old.`, '',
    '| Tool | Fact | Source | Checked |', '|---|---|---|---|', ...sources, ''
  ].join('\n');
}

const csvCell = v => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function renderCompareCsv(data) {
  const lines = ['tool,fact,value,source,date'];
  for (const t of data.tools) for (const k of FACTS) {
    const f = t.facts[k];
    lines.push([t.id, k, Array.isArray(f.value) ? f.value.join(';') : f.value, f.source, f.date].map(csvCell).join(','));
  }
  return `${lines.join('\n')}\n`;
}

// One-screen summary shown on phones.
export function compareSummary(data) {
  const items = rivals(data).map(t => `<li><strong>${xml(t.name)}</strong>: choose it if ${xml(t.chooseIf)}.</li>`).join('');
  return `<section class="cmp-phone" aria-label="Quick comparison"><h2>Quick pick</h2><ul>${items}</ul></section>`;
}

export function buildCompare(root = REPO_ROOT) {
  const data = syncCompare(readJsonFile(root, 'data/compare.json'), readJsonFile(root, 'benchmarks/results.json'));
  const json = jsonText(data), csv = renderCompareCsv(data);
  return {
    'data/compare.json': json,
    'data/compare.csv': csv,
    'documents/evalsutra/html/assets/compare.json': json,
    'documents/evalsutra/html/assets/compare.csv': csv,
    'documents/evalsutra/18-compare.md': renderCompareMarkdown(data),
    'README.md': replaceBlock(readText(root, 'README.md'), 'compare', renderReadmeTable(data), { before: '## Why agent evaluation needs this' })
  };
}

if (isMain(import.meta.url)) runGenerator('build-compare', buildCompare());
