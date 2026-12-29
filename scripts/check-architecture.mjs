#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-144: architecture docs match the code layout and the dependency rules hold.
import { existsSync, readdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import { OPT_IN, scanOffline } from '../packages/core/offline.mjs';
import { rootFromEnv, readText, readJsonFile, staleOutputs, finishCheck, isMain } from './gen-lib.mjs';
import { buildArchitecture, importGraph, partOf, DIAGRAMS, RULES } from './build-architecture.mjs';
import { parseMermaid } from './flowchart.mjs';

const ADRS = ['001-offline.md', '002-language.md', '003-outputs.md', '004-licence.md', '005-rule-format.md'];
const prefix = p => {
  if (!/^\^[A-Za-z0-9_./-]+$/.test(p || '')) throw new Error(`unsupported rule path ${p}`);
  return p.slice(1);
};

export function dependencyErrors(graph, rules, data) {
  const errors = [];
  for (const [f, deps] of graph) {
    for (const d of deps) {
      if (d.startsWith('node:')) continue;
      if (!graph.has(d)) errors.push(`${f} imports unknown module ${d}`);
    }
  }
  if (!rules.some(r => r.to?.circular)) errors.push('dependency rules missing a no-cycles rule');
  for (const r of rules) {
    if (r.to?.circular) continue;
    let from, to;
    try { from = prefix(r.from?.path); to = prefix(r.to?.path); } catch (e) { errors.push(`${r.name}: ${e.message}`); continue; }
    for (const [f, deps] of graph) {
      if (!f.startsWith(from)) continue;
      for (const d of deps) if (d.startsWith(to)) errors.push(`${r.name}: ${f} imports ${d}`);
    }
  }
  const state = new Map();
  const visit = (n, path) => {
    if (state.get(n) === 2) return;
    if (state.get(n) === 1) { errors.push(`cycle: ${[...path.slice(path.indexOf(n)), n].join(' -> ')}`); return; }
    state.set(n, 1);
    for (const d of graph.get(n) || []) if (graph.has(d)) visit(d, [...path, n]);
    state.set(n, 2);
  };
  for (const f of graph.keys()) visit(f, []);

  const isOptIn = f => Object.hasOwn(OPT_IN, posix.basename(f));
  for (const [f, deps] of graph) {
    for (const d of deps) if (graph.has(d) && isOptIn(d) && !data.optInImporters.includes(f)) errors.push(`${f} must not import opt-in module ${d}`);
  }
  for (const start of data.offlineRoots) {
    if (!graph.has(start)) { errors.push(`offline root missing: ${start}`); continue; }
    const seen = new Set([start]);
    const todo = [start];
    while (todo.length) {
      for (const d of graph.get(todo.pop()) || []) {
        if (!graph.has(d) || seen.has(d)) continue;
        seen.add(d);
        if (isOptIn(d)) errors.push(`${start} reaches opt-in module ${d}`);
        todo.push(d);
      }
    }
  }
  return errors;
}

export function checkArchitecture(root) {
  const errors = [];
  const need = ['ARCHITECTURE.md', 'data/architecture.json', RULES, 'packages', 'README.md', 'docs/adr/000-template.md', ...ADRS.map(a => `docs/adr/${a}`), ...DIAGRAMS.map(d => `docs/architecture/${d}.mmd`), 'documents/evalsutra/23-architecture.md', 'documents/evalsutra/html/23-architecture.html', '.github/workflows/diagrams.yml'];
  for (const f of need) if (!existsSync(join(root, f))) errors.push(`missing ${f}`);
  if (errors.length) return errors;
  const data = readJsonFile(root, 'data/architecture.json');
  const graph = importGraph(root);

  const charts = {};
  for (const d of DIAGRAMS) {
    try { charts[d] = parseMermaid(readText(root, `docs/architecture/${d}.mmd`)); } catch (e) { errors.push(`${d}.mmd: ${e.message}`); }
  }
  if (charts.parts) {
    const listed = new Set(charts.parts.groups.flatMap(g => g.nodes.map(n => (g.id === 'part_root' ? `packages/${n.label}` : `${g.label}/${n.label}`))));
    for (const m of listed) if (!graph.has(m)) errors.push(`parts.mmd lists missing module ${m}`);
    for (const m of graph.keys()) if (!listed.has(m)) errors.push(`parts.mmd has no entry for ${m}`);
  }
  for (const m of graph.keys()) if (!Object.hasOwn(data.parts, partOf(m))) errors.push(`data/architecture.json has no part for ${m}`);
  for (const d of Object.values(data.diagrams)) for (const n of d.nodes) if (n.module && !graph.has(n.module)) errors.push(`${d.title}: missing module ${n.module}`);
  for (const s of data.request) if (!graph.has(s.module)) errors.push(`request step: missing module ${s.module}`);
  for (const f of Object.keys(OPT_IN)) if (!data.diagrams.trust.optIn[f]) errors.push(`trust diagram missing opt-in ${f}`);

  errors.push(...dependencyErrors(graph, readJsonFile(root, RULES).forbidden || [], data));
  for (const h of scanOffline(root)) errors.push(`network or process API in ${h}`);

  const arch = readText(root, 'ARCHITECTURE.md');
  for (const h of ['## Purpose', '## Main parts', '## One request from input to report', '## Where files are read and written', '## Trust boundary']) if (!arch.includes(h)) errors.push(`ARCHITECTURE.md missing ${h}`);
  for (const f of readdirSync(join(root, 'docs/adr')).filter(n => n.endsWith('.md'))) {
    const t = readText(root, `docs/adr/${f}`);
    for (const k of ['Status', 'Date', 'Context', 'Decision', 'Consequences']) if (!t.includes(`- ${k}:`)) errors.push(`docs/adr/${f} missing ${k}`);
  }
  const html = readText(root, 'documents/evalsutra/html/23-architecture.html');
  for (const d of DIAGRAMS) if (!html.includes(`data-flow="arch-${d}"`)) errors.push(`architecture page missing diagram ${d}`);
  if ((html.match(/data-zoom="1"/g) || []).length < DIAGRAMS.length) errors.push('architecture page missing zoom controls');
  for (const a of ADRS) if (!html.includes(`docs/adr/${a}"`)) errors.push(`architecture page missing link to ${a}`);
  if (!html.includes('nothing unless the user opts in')) errors.push('architecture page missing trust statement');
  if (!readText(root, 'README.md').includes('evalsutra/architecture/')) errors.push('README missing architecture page link');
  if (!readText(root, '.github/workflows/diagrams.yml').includes('scripts/render-diagrams.mjs')) errors.push('diagrams.yml missing mermaid-cli render');

  if (!errors.length) for (const s of staleOutputs(root, buildArchitecture(root))) errors.push(`stale ${s}`);
  return errors;
}

if (isMain(import.meta.url)) finishCheck('architecture', checkArchitecture(rootFromEnv()));
