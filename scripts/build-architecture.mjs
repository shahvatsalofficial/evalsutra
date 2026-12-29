#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-144: generate architecture diagrams, ARCHITECTURE.md and the Pages page from data and the code layout.
import { readdirSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { OPT_IN } from '../packages/core/offline.mjs';
import { REPO_ROOT, readText, readJsonFile, replaceBlock, runGenerator, isMain } from './gen-lib.mjs';
import { toMermaid } from './flowchart.mjs';

const REPO = 'https://github.com/shahvatsalofficial/evalsutra/blob/main/';
export const DIAGRAMS = ['context', 'parts', 'data-flow', 'trust'];
export const RULES = 'docs/architecture/.dependency-cruiser.json';

export function modules(root) {
  const out = [];
  const walk = rel => {
    for (const name of readdirSync(join(root, rel)).sort()) {
      const p = `${rel}/${name}`;
      if (statSync(join(root, p)).isDirectory()) walk(p);
      else if (name.endsWith('.mjs')) out.push(p);
    }
  };
  walk('packages');
  return out;
}

export function importsOf(root, file) {
  const text = readText(root, file);
  const specs = [...text.matchAll(/(?:^|[;\n])\s*(?:import|export)\b[^;'"]*?\bfrom\s*['"]([^'"]+)['"]|(?:^|[;\n])\s*import\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1] || m[2] || m[3]);
  return [...new Set(specs)].map(s => (s.startsWith('.') ? posix.join(posix.dirname(file), s) : s));
}

export function importGraph(root) {
  return new Map(modules(root).map(f => [f, importsOf(root, f)]));
}

export const partOf = file => { const bits = file.split('/'); return bits.length > 2 ? bits[1] : 'root'; };
const nodeId = file => file.replace(/^packages\//, '').replace(/\.mjs$/, '').replace(/[^A-Za-z0-9]/g, '_');

export function partsChart(root, data) {
  const graph = importGraph(root);
  const groups = new Map();
  for (const f of graph.keys()) {
    const p = partOf(f);
    if (!groups.has(p)) groups.set(p, { id: `part_${p}`, label: p === 'root' ? 'packages/index.mjs' : `packages/${p}`, nodes: [] });
    groups.get(p).nodes.push({ id: nodeId(f), label: f.split('/').slice(p === 'root' ? 1 : 2).join('/') });
  }
  const order = Object.keys(data.parts);
  const list = [...groups.entries()].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([, g]) => g);
  const edges = new Map();
  for (const [f, deps] of graph) {
    for (const d of deps) {
      if (!graph.has(d)) continue;
      const a = partOf(f), b = partOf(d);
      // Folder-level edges follow the declared order so the picture has no loops.
      if (a !== b && order.indexOf(a) < order.indexOf(b)) edges.set(`${a}>${b}`, { from: `part_${a}`, to: `part_${b}` });
    }
  }
  const all = [...edges.values()];
  const reaches = (a, b) => all.some(e => e.from === a && (e.to === b || reaches(e.to, b)));
  const direct = all.filter(e => !all.some(o => o.from === e.from && o.to !== e.to && reaches(o.to, e.to)));
  return { dir: 'TB', groups: list, edges: direct };
}

export function chartFor(root, data, name) {
  if (name === 'parts') return partsChart(root, data);
  const d = data.diagrams[name];
  const chart = { dir: d.dir, nodes: d.nodes.map(n => ({ id: n.id, label: n.label })), edges: d.edges.map(e => ({ ...e })) };
  if (name === 'trust') {
    for (const [file, cmd] of Object.entries(OPT_IN)) {
      const id = nodeId(file);
      chart.nodes.push({ id, label: `Opt-in: ${cmd}` }, { id: `${id}_out`, label: d.optIn[file] || file });
      chart.edges.push({ from: 'user', to: id, dashed: true }, { from: id, to: `${id}_out`, dashed: true });
    }
  }
  return chart;
}

export function diagramMeta(data, name, root = REPO_ROOT) {
  if (name === 'parts') {
    const order = Object.keys(data.parts);
    const graph = importGraph(root);
    const back = new Set();
    for (const [f, deps] of graph) for (const d of deps) if (graph.has(d) && order.indexOf(partOf(f)) > order.indexOf(partOf(d))) back.add(d);
    const extra = back.size ? ` Not drawn: imports back into ${[...back].sort().join(', ')}.` : '';
    return { title: 'Parts', caption: `Every module under packages/, grouped by folder. Arrows show which folder uses which, with indirect links left out.${extra}` };
  }
  return { title: data.diagrams[name].title, caption: data.diagrams[name].caption };
}

export function adrs(root) {
  return readdirSync(join(root, 'docs/adr')).filter(n => /^\d{3}-.+\.md$/.test(n) && !n.startsWith('000')).sort().map(file => {
    const text = readText(root, `docs/adr/${file}`);
    const field = k => new RegExp(`^- ${k}: (.*)$`, 'm').exec(text)?.[1] ?? '';
    return { file, title: /^# (.+)$/m.exec(text)?.[1] ?? file, status: field('Status'), decision: field('Decision') };
  });
}

export function buildArchitecture(root = REPO_ROOT) {
  const data = readJsonFile(root, 'data/architecture.json');
  const rules = readJsonFile(root, RULES).forbidden;
  const out = {};
  for (const name of DIAGRAMS) out[`docs/architecture/${name}.mmd`] = toMermaid(chartFor(root, data, name));
  const mods = modules(root);
  const parts = Object.entries(data.parts).map(([p, text]) => `- \`${p === 'root' ? 'packages/index.mjs' : `packages/${p}/`}\`: ${text}`);
  const request = data.request.map((s, i) => `${i + 1}. ${s.text} (\`${s.module}\`)`);
  const files = ['| Action | Where | Why |', '|---|---|---|', ...data.files.map(f => `| ${f.action} | \`${f.path}\` | ${f.why} |`)];
  const optIn = Object.entries(OPT_IN).map(([f, cmd]) => `- \`${cmd}\`: ${data.diagrams.trust.optIn[f]} (\`packages/core/${f}\`).`);
  const ruleLines = [
    ...rules.map(r => `- \`${r.name}\`: ${r.comment}`),
    '- `offline-core`: only the opt-in modules may use network or process APIs.',
    `- \`opt-in-callers\`: only ${data.optInImporters.map(f => `\`${f}\``).join(', ')} may import an opt-in module.`,
    '- `offline-roots`: the grader, the public entry point, the MCP server and the reporters cannot reach an opt-in module.'
  ];
  const records = adrs(root);
  const trust = 'What leaves the machine: nothing unless the user opts in. Default replay reads local JSON and writes local reports. These commands are the only opt-in exceptions:';
  const limits = 'Report signatures are Ed25519. `release.yml` signs release `SHA256SUMS` with Sigstore. Live IDE skill discovery is unverified. OpenSSF Gold is not claimed.';

  out['ARCHITECTURE.md'] = [
    '# Architecture', '',
    '## Purpose', '', data.purpose, '',
    '## Main parts', '', ...parts, '',
    `All ${mods.length} modules are listed in [docs/architecture/parts.mmd](docs/architecture/parts.mmd).`, '',
    '## One request from input to report', '', ...request, '',
    '## Where files are read and written', '', ...files, '',
    '## Trust boundary', '', trust, '', ...optIn, '', limits, '',
    '## Diagrams', '',
    ...DIAGRAMS.flatMap(name => [`### ${diagramMeta(data, name, root).title}`, '', diagramMeta(data, name, root).caption, '', '```mermaid', out[`docs/architecture/${name}.mmd`].trimEnd(), '```', '']),
    '## Dependency rules', '',
    `Rules live in \`${RULES}\` and \`data/architecture.json\`. \`node scripts/check-architecture.mjs\` enforces them. ArchSutra can copy the folder rules with \`npx archsutra-ai import-rules docs/architecture --dry-run\`.`, '',
    ...ruleLines, '',
    '## Decision records', '',
    ...records.map(r => `- [${r.title}](docs/adr/${r.file})`), '',
    'Template: [docs/adr/000-template.md](docs/adr/000-template.md). Full chapter: [documents/evalsutra/03-architecture.md](documents/evalsutra/03-architecture.md).', ''
  ].join('\n');

  out['documents/evalsutra/23-architecture.md'] = [
    '# Architecture overview', '',
    data.purpose, '',
    '## Main parts', '', ...parts, '',
    '## One request from input to report', '', ...request, '',
    '## Where files are read and written', '', ...files, '',
    '## Trust boundary', '', trust, '', ...optIn, '', limits, '',
    '## Diagrams', '',
    'Use the zoom buttons to look closer. Each diagram has a text version.', '',
    ...DIAGRAMS.flatMap(name => [`### ${diagramMeta(data, name, root).title}`, '', `<!--@arch:${name}-->`, '']),
    '## Dependency rules', '',
    `CI enforces these rules from \`${RULES}\`.`, '', ...ruleLines, '',
    '## Decision records', '',
    ...records.map(r => `- [${r.title}](${REPO}docs/adr/${r.file}): ${r.decision}`), '',
    `Source: [ARCHITECTURE.md](${REPO}ARCHITECTURE.md). Full chapter: [Architecture](03-architecture.md).`, ''
  ].join('\n');

  out['README.md'] = replaceBlock(readText(root, 'README.md'), 'architecture', [
    '## Architecture', '',
    'EvalSutra reads your suite and observations, grades each rule on your machine and writes reports to a local folder. What leaves the machine: nothing unless you opt in.', '',
    'Diagrams, file locations and decision records: [ARCHITECTURE.md](ARCHITECTURE.md) and the [architecture page](https://shahvatsalofficial.github.io/evalsutra/architecture/).'
  ].join('\n'), { before: '## Repository map' });
  return out;
}

if (isMain(import.meta.url)) runGenerator('build-architecture', buildArchitecture());
