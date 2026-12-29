#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-77: llms.txt, facts block, AI crawler rules, registry listings and AI visibility from one set of data files.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT, readText, readJsonFile, jsonText, replaceBlock, runGenerator, isMain } from './gen-lib.mjs';

export function productFacts(root = REPO_ROOT) {
  const status = readJsonFile(root, 'data/status.json');
  const pkg = readJsonFile(root, 'package.json');
  const log = readText(root, 'CHANGELOG.md');
  const heading = `## ${pkg.version} (`;
  const line = log.split('\n').find(l => l.startsWith(heading)) || '';
  const released = /^(\d{4}-\d{2}-\d{2})\)/.exec(line.slice(heading.length))?.[1];
  if (!released) throw new Error(`CHANGELOG.md has no dated heading for ${pkg.version}`);
  return { ...status, license: pkg.license, version: pkg.version, released };
}

export function factRows(f) {
  return [
    ['What', f.what],
    ['Who', f.who],
    ['Licence', f.license],
    ['Version', f.version],
    ['Offline', f.offline],
    ['Last release', f.released]
  ];
}

export function renderFacts(f) {
  return ['| Fact | Value |', '|---|---|', ...factRows(f).map(([k, v]) => `| ${k} | ${v} |`)].join('\n');
}

export function renderRobots(bots, site) {
  const lines = ['User-agent: *', 'Allow: /', ''];
  for (const b of bots.bots) lines.push(`User-agent: ${b.agent}`, `${b.rule}: /`, '');
  lines.push(`Sitemap: ${site}sitemap.xml`, '');
  return lines.join('\n');
}

const STOP = new Set('a an and are as at be can do does for from how i in is it its my of on or the this to use what when who why with you your evalsutra'.split(' '));
const words = s => (s.toLowerCase().match(/[a-z0-9_]+/g) || []).filter(w => !STOP.has(w)).map(w => (w.length > 4 ? w.replace(/(ing|s)$/, '') : w));

export function scoreVisibility(questions, faq, date) {
  const results = questions.map(question => {
    const q = [...new Set(words(question))];
    let best = { id: null, score: 0 };
    for (const item of faq.items) {
      const head = new Set(words(`${item.id.replace(/-/g, ' ')} ${item.q}`));
      const body = new Set(words(`${item.a} ${(item.tags || []).join(' ')}`));
      const hits = q.reduce((n, w) => n + (head.has(w) ? 1 : body.has(w) ? 0.5 : 0), 0);
      const score = q.length ? hits / q.length : 0;
      if (score > best.score) best = { id: item.id, score };
    }
    return { question, faq: best.id, score: Math.round(best.score * 100) / 100, answered: best.score >= 0.5 };
  });
  return { schemaVersion: 1, date, method: 'Local keyword overlap between each buyer question and docs/faq.json. No online calls.', answered: results.filter(r => r.answered).length, total: results.length, results };
}

export function renderLlms(root, f) {
  const faq = readJsonFile(root, 'docs/faq.json');
  const compare = readJsonFile(root, 'data/compare.json');
  const bench = readJsonFile(root, 'benchmarks/results.json');
  const dir = join(root, 'documents/evalsutra');
  const docs = readdirSync(dir).filter(n => n.endsWith('.md') && n !== 'README.md').sort()
    .map(n => `- [${/^#\s+(.*)$/m.exec(readText(root, `documents/evalsutra/${n}`))?.[1] ?? n}](documents/evalsutra/${n})`);
  return [
    `# ${f.name}`, '',
    `> ${f.what}. ${f.license}, created by ${f.author}.`, '',
    `${f.name} ${f.version}, released ${f.released}. ${f.summary}`, '',
    '## Facts', '',
    ...factRows(f).map(([k, v]) => `- ${k}: ${v}`),
    `- Grader check: ${bench.correct} of ${bench.cases} synthetic known-answer cases correct, ${bench.falsePass} false passes (${bench.date})`, '',
    '## Offline install', f.offlineInstall, '',
    '## Docs',
    `- [Live documentation site](${f.site}): same pages as below, rendered`,
    '- [README](README.md): overview, quick start, proof',
    ...docs,
    '- [ARCHITECTURE.md](ARCHITECTURE.md)', '',
    '## FAQ',
    ...faq.items.map(i => `- [${i.q}](${f.site}html/faq-${i.id}.md): ${i.a}`), '',
    '## Compare',
    ...compare.tools.filter(t => t.id !== 'evalsutra').map(t => `- ${t.name}: choose it if ${t.chooseIf} (${compare.updated})`), '',
    '## Quick start', f.quickStart, '',
    '## Optional',
    '- [Changelog](CHANGELOG.md)',
    `- [Licence: ${f.license}](LICENSE)`, ''
  ].join('\n');
}

export function mcpServer(f) {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json',
    name: 'io.github.shahvatsalofficial/evalsutra',
    description: f.listingDescription,
    repository: { url: f.repo, source: 'github' },
    websiteUrl: f.site,
    version: f.version,
    packages: [{ registryType: 'npm', identifier: 'evalsutra', version: f.version, transport: { type: 'stdio' }, packageArguments: [{ type: 'positional', value: 'mcp' }] }]
  };
}

export function buildAieo(root = REPO_ROOT) {
  const f = productFacts(root);
  const faq = readJsonFile(root, 'docs/faq.json');
  const bots = readJsonFile(root, 'data/ai-bots.json');
  const questions = readJsonFile(root, 'data/buyer-questions.json').questions;
  const out = {};
  out['llms.txt'] = renderLlms(root, f);
  out['README.md'] = replaceBlock(readText(root, 'README.md'), 'facts', `${renderFacts(f)}\n\n${f.listingDescription}`, { before: 'Created by **Vatsal Shah**.' });
  out['docs/seo/ai-bots.md'] = [
    '# AI crawler rules', '',
    `Default: ${bots.default}`, '',
    '| Bot | Purpose | Rule | Why |', '|---|---|---|---|',
    ...bots.bots.map(b => `| ${b.agent} | ${b.purpose} | ${b.rule} | ${b.why} |`), '',
    'Generated from `data/ai-bots.json`. `scripts/pages-extra.mjs` writes the same rules to Pages `robots.txt`. Crawlers read `robots.txt` only at the host root, so on a project site this file is advisory.', ''
  ].join('\n');
  out['server.json'] = jsonText(mcpServer(f));
  const plugin = readJsonFile(root, '.claude-plugin/plugin.json');
  out['.claude-plugin/plugin.json'] = jsonText({ ...plugin, description: f.listingDescription });
  const market = readJsonFile(root, '.claude-plugin/marketplace.json');
  market.plugins[0].description = f.listingDescription;
  out['.claude-plugin/marketplace.json'] = jsonText(market);
  out['data/listings.json'] = jsonText({
    schemaVersion: 1,
    listings: [
      { id: 'mcp-registry', name: 'MCP Registry', file: 'server.json', description: f.listingDescription, status: 'ready' },
      { id: 'claude-marketplace', name: 'Claude Code plugin marketplace', file: '.claude-plugin/marketplace.json', description: f.listingDescription, status: 'listed' }
    ]
  });
  let date = f.released;
  try { date = readJsonFile(root, 'data/ai-visibility.json').date || date; } catch { /* first build */ }
  out['data/ai-visibility.json'] = jsonText(scoreVisibility(questions, faq, date));
  return out;
}

if (isMain(import.meta.url)) runGenerator('build-aieo', buildAieo());
