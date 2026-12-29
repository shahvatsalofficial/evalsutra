#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-157: every comparison claim has a dated, sourced fact in data/compare.json.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { rootFromEnv, readText, readJsonFile, blockOf, staleOutputs, finishCheck, isMain } from './gen-lib.mjs';
import { FACTS } from './compare-facts.mjs';
import { buildCompare, rivals, self, rivalWins } from './build-compare.mjs';

const DAY = 86400000;
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s));

export function checkCompare(root, now) {
  const errors = [];
  for (const f of ['data/compare.json', 'benchmarks/results.json', 'README.md', 'documents/evalsutra/18-compare.md', 'documents/evalsutra/html/18-compare.html', '.github/workflows/refresh-data.yml']) {
    if (!existsSync(join(root, f))) errors.push(`missing ${f}`);
  }
  if (errors.length) return errors;
  const data = readJsonFile(root, 'data/compare.json');
  if (!Array.isArray(data.tools) || data.tools.length < 2 || !self(data)) return ['compare.json needs evalsutra and at least one rival'];
  if (!isDate(data.updated)) return ['compare.json has a bad updated date'];
  const maxAge = Math.min(Number(data.maxAgeDays) || 120, 120);
  const ref = Date.parse(now || data.updated);
  for (const t of data.tools) {
    if (!t.id || !t.name || !t.source) errors.push(`incomplete tool ${t.id ?? '?'}`);
    for (const k of FACTS) {
      const f = t.facts?.[k];
      if (!f || f.value === undefined) { errors.push(`${t.id}: missing fact ${k}`); continue; }
      if (!/^https:\/\//.test(f.source || '') && !(f.source && existsSync(join(root, f.source)))) errors.push(`${t.id}.${k}: missing source`);
      if (!isDate(f.date)) { errors.push(`${t.id}.${k}: bad date`); continue; }
      const age = (ref - Date.parse(f.date)) / DAY;
      if (age < 0 || age > maxAge) errors.push(`${t.id}.${k}: fact is ${age} days old (limit ${maxAge})`);
    }
    for (const feat of t.facts?.features?.value || []) if (!data.features?.[feat]) errors.push(`${t.id}: unknown feature ${feat}`);
    if (t.id !== 'evalsutra' && !t.chooseIf) errors.push(`${t.id}: missing choose them if`);
  }
  if (errors.length) return errors;

  const readme = blockOf(readText(root, 'README.md'), 'compare');
  if (!readme) errors.push('README missing generated compare block');
  const page = readText(root, 'documents/evalsutra/18-compare.md');
  const names = new Set(data.tools.map(t => t.name));
  for (const [where, text] of [['README', readme || ''], ['compare page', page]]) {
    for (const [, first] of text.matchAll(/^\| ([^|]+?) \|/gm)) {
      if (first !== 'Tool' && !names.has(first)) errors.push(`${where}: claim for ${first} has no key in compare.json`);
    }
  }
  for (const t of rivals(data)) if (!rivalWins(data, t).length) errors.push(`${t.id}: no row where the rival wins`);
  const html = readText(root, 'documents/evalsutra/html/18-compare.html');
  if (!html.includes('class="cmp-phone"')) errors.push('compare page missing phone summary');
  for (const f of ['assets/compare.json', 'assets/compare.csv']) if (!html.includes(`href="${f}"`)) errors.push(`compare page missing download ${f}`);
  if (!page.includes('## How to reproduce') || !page.includes('benchmarks/results.json')) errors.push('compare page missing reproduce box');
  const wf = readText(root, '.github/workflows/refresh-data.yml');
  if (!wf.includes('scripts/refresh-data.mjs compare --pr')) errors.push('refresh-data.yml missing compare job');
  for (const s of staleOutputs(root, buildCompare(root))) errors.push(`stale ${s}`);
  return errors;
}

if (isMain(import.meta.url)) {
  const at = process.argv.indexOf('--now');
  finishCheck('compare', checkCompare(rootFromEnv(), at > 0 ? process.argv[at + 1] : undefined));
}
