#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Generates CLI/report reference, skills catalog tables, changelog page, and pages.json.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listSkills } from '../packages/cli/install.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'documents/evalsutra');
const check = process.argv.includes('--check');

function read(p) { return readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n'); }
function pkg() { return JSON.parse(read('package.json')); }

export function cliCommands() {
  const src = read('packages/cli/evalsutra.mjs');
  const help = /const HELP = \{([\s\S]*?)\n\};/.exec(src);
  if (!help) throw new Error('CLI HELP block missing');
  const rows = [];
  for (const m of help[1].matchAll(/^\s+(?:'([^']+)'|([A-Za-z0-9-]+)):\s+'((?:\\'|[^'])*)'/gm)) {
    const name = m[1] || m[2];
    if (name === '_') continue;
    rows.push({ name, help: m[3].replace(/\\n/g, ' ').replace(/\\'/g, "'") });
  }
  if (!rows.length) throw new Error('no CLI commands parsed');
  return rows;
}

export function reportFields() {
  const schema = JSON.parse(read('schemas/report.schema.json'));
  return Object.keys(schema.properties || {}).sort();
}

export function skillRows() {
  return listSkills().map(name => {
    const md = read(`.agents/skills/${name}/SKILL.md`);
    const desc = /^description:\s*(.+)$/m.exec(md)?.[1]?.trim() || '';
    return { name, desc };
  });
}

function replaceBlock(md, name, body) {
  const start = `<!-- generated:${name} -->`;
  const end = `<!-- /generated:${name} -->`;
  const block = `${start}\n${body.trim()}\n${end}`;
  if (md.includes(start) && md.includes(end)) {
    return md.replace(new RegExp(`${start}[\\s\\S]*?${end}`), block);
  }
  return `${md.trimEnd()}\n\n${block}\n`;
}

export function renderCliTable() {
  const lines = ['| Command | Purpose |', '|---|---|'];
  for (const row of cliCommands()) lines.push(`| \`${row.name}\` | ${row.help.replace(/\|/g, '\\|')} |`);
  return lines.join('\n');
}

export function renderReportFields() {
  return reportFields().map(f => `- \`${f}\``).join('\n');
}

export function renderSkillsTable() {
  const ver = pkg().version;
  const lines = [`| Skill | Purpose | CLI support in v${ver} |`, '|---|---|---|'];
  for (const row of skillRows()) lines.push(`| \`${row.name}\` | ${row.desc.replace(/\|/g, '\\|')} | see technical reference |`);
  return lines.join('\n');
}

export function renderChangelogPage() {
  const ver = pkg().version;
  const log = read('CHANGELOG.md');
  return `# Changelog\n\nThis page is generated from \`CHANGELOG.md\`. Current package version: **${ver}**.\n\n${log.replace(/^# Changelog\n+/, '')}`;
}

export function pagesInventory() {
  const html = readdirSync(join(SRC, 'html')).filter(n => n.endsWith('.html')).sort();
  const groups = [
    ['Start here', ['05-user-guide', '21-playground', '14-real-world-scenarios', '15-how-it-works', '27-flows-and-gaps', '01-executive-summary']],
    ['Concepts', ['02-functional-specification', '03-architecture', '23-architecture', '06-skills-catalog', '18-compare', '25-benchmarks']],
    ['Reference', ['04-technical-reference', '24-changelog', '07-security-and-legal', '08-testing-and-evidence', '09-audit-and-trust', '16-threat-model', '19-security-glance', '20-stability', '22-offline-install']],
    ['Project', ['10-ci-cd-and-release', '11-faq-and-glossary', '12-contributor-handbook', '13-roadmap-and-status', '17-brand', '26-launch-and-growth']]
  ];
  const nav = [
    { href: 'index.html', label: 'Home' },
    { href: '21-playground.html', label: 'Playground' },
    { href: '05-user-guide.html', label: 'Docs' },
    { href: '14-real-world-scenarios.html', label: 'Scenarios' },
    { href: '../evidence/README.html', label: 'Evidence' }
  ];
  const pages = [
    { id: 'index', file: 'index.html', nav: true },
    ...groups.flatMap(([, keys]) => keys.map(id => ({ id, file: `${id}.html`, nav: true }))),
    ...html.filter(n => n.startsWith('faq-')).map(file => ({ id: file.replace(/\.html$/, ''), file, nav: false })),
    { id: 'verify', file: 'verify.html', nav: false },
    { id: 'review', file: 'review.html', nav: false },
    { id: 'evidence', file: '../evidence/README.html', nav: true }
  ];
  return { schemaVersion: 1, version: pkg().version, nav, groups: groups.map(([name, keys]) => ({ name, pages: keys })), pages };
}

export function syncFaqPage(md, items) {
  const answers = new Map(items.map(i => [i.q, i.a]));
  return md.replace(/^\*\*(.+?)\*\* .*$/gm, (line, q) => (answers.has(q) ? `**${q}** ${answers.get(q)}` : line));
}

export function buildReference() {
  const tech = replaceBlock(replaceBlock(read('documents/evalsutra/04-technical-reference.md'), 'cli-commands', `## Commands\n\nGenerated from the CLI help text.\n\n${renderCliTable()}`), 'report-fields', `## Report fields\n\nGenerated from \`schemas/report.schema.json\`.\n\n${renderReportFields()}`);
  const skills = replaceBlock(read('documents/evalsutra/06-skills-catalog.md'), 'skills-table', `## The ${skillRows().length} skills\n\nGenerated from \`.agents/skills/*/SKILL.md\`.\n\n${renderSkillsTable()}`);
  const changelog = renderChangelogPage();
  const pages = `${JSON.stringify(pagesInventory(), null, 2)}\n`;
  return {
    'documents/evalsutra/04-technical-reference.md': tech.endsWith('\n') ? tech : `${tech}\n`,
    'documents/evalsutra/06-skills-catalog.md': skills.endsWith('\n') ? skills : `${skills}\n`,
    'documents/evalsutra/24-changelog.md': changelog.endsWith('\n') ? changelog : `${changelog}\n`,
    'documents/evalsutra/11-faq-and-glossary.md': syncFaqPage(read('documents/evalsutra/11-faq-and-glossary.md'), JSON.parse(read('docs/faq.json')).items),
    'pages.json': pages
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const built = buildReference();
  const stale = [];
  for (const [rel, content] of Object.entries(built)) {
    const path = join(ROOT, rel);
    if (check) {
      if (!existsSync(path) || readFileSync(path, 'utf8').replace(/\r\n/g, '\n') !== content) stale.push(rel);
    } else writeFileSync(path, content);
  }
  if (stale.length) {
    console.error(`stale generated pages: ${stale.join(', ')}. Run: node scripts/build-reference.mjs`);
    process.exit(1);
  }
  console.log(`${check ? 'Checked' : 'Built'} reference pages`);
}
