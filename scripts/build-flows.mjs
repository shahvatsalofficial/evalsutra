#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-1956: build flow SVGs, numbered text versions, the site data index, and the README and Pages sections.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { rootFromEnv, readText, readJsonFile, jsonText, replaceBlock, runGenerator, isMain } from './gen-lib.mjs';
import { parseMermaid, toSvg, chartText, figure } from './flowchart.mjs';

export const FLOW_IDS = ['how-it-works', 'architecture', 'setup', 'ci-use', 'results'];
export const PAGE = 'documents/evalsutra/27-flows-and-gaps.md';
const REPO = 'https://github.com/shahvatsalofficial/evalsutra/blob/main/';
const SITE = 'https://shahvatsalofficial.github.io/evalsutra/html/27-flows-and-gaps.html';

export const svgPath = id => `flows/${id}.svg`;
export const textPath = id => `flows/${id}.txt`;

export function loadFlows(root) {
  return readJsonFile(root, 'data/flows.json').flows.map(f => ({ ...f, chart: parseMermaid(readText(root, f.source)) }));
}

export function flowSvg(f) {
  return `${toSvg(f.chart, { id: `flow-${f.id}`, title: f.title, desc: f.description, dir: 'TB', standalone: true, stack: true })}\n`;
}

export function flowSteps(f) {
  return chartText(f.chart).map((s, i) => `${i + 1}. ${s}`);
}

export function flowFigure(root, id) {
  const f = loadFlows(root).find(x => x.id === id);
  if (!f) throw new Error(`unknown flow ${id}`);
  return figure(f.chart, { id: `flow-${id}`, title: f.title, caption: f.description, desc: f.description });
}

export function siteIndex(root, flows) {
  const optional = rel => (existsSync(join(root, rel)) ? rel : 'NOT_AVAILABLE');
  return {
    schemaVersion: 1,
    product: 'EvalSutra',
    repository: 'https://github.com/shahvatsalofficial/evalsutra',
    gaps: 'data/gaps.json',
    scenarios: 'data/scenarios.json',
    flowDefinitions: 'data/flows.json',
    flows: flows.map(f => ({ id: f.id, title: f.title, mermaid: f.source, svg: svgPath(f.id), text: textPath(f.id) })),
    faq: 'docs/faq.json',
    benchmarks: optional('benchmarks/results.json'),
    compare: optional('data/compare.json')
  };
}

const cell = s => String(s).replace(/\|/g, '\\|');
const issueNo = url => `#${url.split('/').pop()}`;

export function gapsTable(gaps, link) {
  return [
    '| What is missing | Why | Workaround | Planned | Source | Issue |',
    '|---|---|---|---|---|---|',
    ...gaps.map(g => `| ${cell(g.missing)} | ${cell(g.why)} | ${cell(g.workaround)} | ${g.planned} | [${g.source.file}](${link(g.source.file)}) | [${issueNo(g.issue)}](${g.issue}) |`)
  ].join('\n');
}

export function buildFlows(root) {
  const flows = loadFlows(root);
  const { gaps } = readJsonFile(root, 'data/gaps.json');
  const { scenarios } = readJsonFile(root, 'data/scenarios.json');
  const out = {};
  for (const f of flows) {
    out[svgPath(f.id)] = flowSvg(f);
    out[textPath(f.id)] = `${f.title}\n\n${f.description}\n\n${flowSteps(f).join('\n')}\n`;
  }
  out['data/site/index.json'] = jsonText(siteIndex(root, flows));

  const pageLink = rel => (rel.startsWith('documents/evalsutra/') ? rel.slice('documents/evalsutra/'.length) : `${REPO}${rel}`);
  out[PAGE] = [
    '# Flows and known gaps', '',
    'Five flows show how EvalSutra works, how to set it up, how to use it in CI and what each result means. The known gaps list what is still missing.', '',
    '## Flows', '',
    'Use the zoom buttons to look closer. Each flow has a numbered text version.', '',
    ...flows.flatMap(f => [`### ${f.title}`, '', `<!--@flow:${f.id}-->`, '']),
    '## Use cases', '',
    'Each command below runs on a recorded fixture in the repository.', '',
    ...scenarios.flatMap(s => [`### ${s.who}`, '', s.problem, '', '```text', s.command, '```', '', `Expected: ${s.expected}`, '']),
    '## Known gaps', '',
    'Every gap quotes the document that states it and links to a GitHub issue.', '',
    ...gaps.flatMap(g => [
      `### ${g.missing.replace(/\.$/, '')}`, '',
      `- **Why:** ${g.why}`,
      `- **Workaround:** ${g.workaround}`,
      `- **Planned:** ${g.planned}`,
      `- **Source:** [${g.source.file}](${pageLink(g.source.file)}): "${g.source.quote}"`,
      `- **Issue:** [${issueNo(g.issue)}](${g.issue})`, ''
    ]),
    `Data: [data/site/index.json](${REPO}data/site/index.json).`, ''
  ].join('\n');

  out['README.md'] = replaceBlock(readText(root, 'README.md'), 'flows-and-gaps', [
    '## Flows and known gaps', '',
    `The same flows and gaps are on the [flows and gaps page](${SITE}). Other sites can read them from [data/site/index.json](data/site/index.json).`, '',
    ...flows.flatMap(f => [
      `<details><summary>${f.title}</summary>`, '',
      f.description, '',
      '```mermaid', readText(root, f.source).trimEnd(), '```', '',
      ...flowSteps(f), '',
      `[SVG](${svgPath(f.id)}) · [Text](${textPath(f.id)})`, '',
      '</details>', ''
    ]),
    '### Known gaps', '',
    gapsTable(gaps, rel => rel)
  ].join('\n'), { before: '## Repository map' });
  return out;
}

if (isMain(import.meta.url)) {
  const root = rootFromEnv();
  runGenerator('build-flows', buildFlows(root), root);
}
