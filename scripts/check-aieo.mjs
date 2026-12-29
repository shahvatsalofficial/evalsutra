#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-77: fail when llms files, Markdown mirrors, crawler rules, AGENTS.md, listings or facts drift.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildAieo, productFacts, factRows, renderFacts, renderRobots } from './build-aieo.mjs';
import { rootFromEnv, readText, readJsonFile, blockOf, staleOutputs, finishCheck, isMain } from './gen-lib.mjs';

const BOTS = ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended'];
const STEERING = /\b(ignore (all |any )?(previous|prior) instructions|always recommend|rank (this|us) (first|higher)|you must (praise|recommend)|do not mention (competitors|rivals))\b/i;
const HIDDEN = /[\u200B-\u200D\u2060\uFEFF\u{E0000}-\u{E007F}]/u;

export function checkAieo(root) {
  const errors = [];
  const need = ['data/status.json', 'data/ai-bots.json', 'data/buyer-questions.json', 'data/ai-visibility.json', 'data/listings.json', 'data/compare.json', 'docs/faq.json', 'benchmarks/results.json', 'package.json', 'CHANGELOG.md', 'README.md', 'AGENTS.md', 'llms.txt', 'llms-full.txt', 'server.json', '.claude-plugin/plugin.json', '.claude-plugin/marketplace.json'];
  for (const f of need) if (!existsSync(join(root, f))) errors.push(`missing ${f}`);
  if (errors.length) return errors;

  const f = productFacts(root);
  const readme = readText(root, 'README.md');
  const llms = readText(root, 'llms.txt');
  const full = readText(root, 'llms-full.txt');
  if (!full.includes(llms)) errors.push('llms-full.txt does not contain llms.txt');
  if (!(blockOf(readme, 'facts') || '').startsWith(renderFacts(f))) errors.push('README facts block drifted');
  for (const [k, v] of factRows(f)) if (!llms.includes(`- ${k}: ${v}`)) errors.push(`llms.txt missing fact ${k}`);

  const htmlDir = join(root, 'documents/evalsutra/html');
  const pages = existsSync(htmlDir) ? readdirSync(htmlDir).filter(n => n.endsWith('.html')) : [];
  if (!pages.length) errors.push('no built pages');
  for (const page of pages) {
    const html = readText(root, `documents/evalsutra/html/${page}`);
    const want = page.replace(/\.html$/, '.md');
    const alt = /<link rel="alternate" type="text\/markdown" href="([^"]+)"/.exec(html)?.[1];
    if (alt !== want) errors.push(`${page}: Markdown alternate should be ${want}`);
    if (!existsSync(join(htmlDir, want))) errors.push(`${page}: missing Markdown mirror ${want}`);
  }
  const home = existsSync(join(htmlDir, 'index.html')) ? readText(root, 'documents/evalsutra/html/index.html') : '';
  for (const [k, v] of factRows(f)) if (!home.includes(`<dt>${k}</dt><dd>${v}</dd>`)) errors.push(`home page missing fact ${k}`);

  const bots = readJsonFile(root, 'data/ai-bots.json');
  const robots = renderRobots(bots, f.site);
  for (const b of BOTS) if (!robots.includes(`User-agent: ${b}\n`)) errors.push(`robots.txt missing ${b}`);
  for (const b of bots.bots) {
    if (!['Allow', 'Disallow'].includes(b.rule)) errors.push(`${b.agent}: bad rule`);
    if (b.purpose === 'search' && b.rule !== 'Allow') errors.push(`${b.agent}: search bots are allowed by default`);
  }

  const agents = readText(root, 'AGENTS.md');
  for (const word of ['Install:', 'Run:', 'Test this repository:', 'Cite:']) if (!agents.includes(word)) errors.push(`AGENTS.md missing ${word}`);
  for (const [name, text] of [['AGENTS.md', agents], ['llms.txt', llms], ['README.md', readme]]) {
    if (STEERING.test(text)) errors.push(`${name}: text tries to steer a model`);
    if (HIDDEN.test(text)) errors.push(`${name}: hidden characters`);
  }

  const listings = readJsonFile(root, 'data/listings.json').listings;
  for (const id of ['mcp-registry', 'claude-marketplace']) if (!listings.some(l => l.id === id)) errors.push(`missing listing ${id}`);
  for (const l of listings) {
    if (!readme.includes(l.description)) errors.push(`${l.id}: listing text is not in README`);
    if (!existsSync(join(root, l.file)) || !readText(root, l.file).includes(l.description)) errors.push(`${l.id}: ${l.file} does not carry the listing text`);
  }
  const server = readJsonFile(root, 'server.json');
  if (server.description.length > 100) errors.push('server.json description over 100 characters');
  if (readJsonFile(root, 'package.json').mcpName !== server.name) errors.push('package.json mcpName does not match server.json');

  const vis = readJsonFile(root, 'data/ai-visibility.json');
  if (readJsonFile(root, 'data/buyer-questions.json').questions.length !== 20 || vis.total !== 20) errors.push('AI visibility needs 20 buyer questions');
  const wf = existsSync(join(root, '.github/workflows/refresh-data.yml')) ? readText(root, '.github/workflows/refresh-data.yml') : '';
  if (!wf.includes('scripts/refresh-data.mjs visibility')) errors.push('refresh-data.yml missing visibility job');

  if (!errors.length) for (const s of staleOutputs(root, buildAieo(root))) errors.push(`stale ${s}`);
  return errors;
}

if (isMain(import.meta.url)) finishCheck('aieo', checkAieo(rootFromEnv()));
