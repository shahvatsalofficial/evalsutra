#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-1956: check the website data pack: gaps, flows, scenarios and the site index.
import { existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, posix } from 'node:path';
import { REPO_ROOT, rootFromEnv, readText, readJsonFile, staleOutputs, finishCheck, isMain, blockOf } from './gen-lib.mjs';
import { parseMermaid } from './flowchart.mjs';
import { FLOW_IDS, PAGE, buildFlows, svgPath } from './build-flows.mjs';

export const SOURCES = ['docs/STATUS.md', 'ROADMAP.md', 'documents/evalsutra/16-threat-model.md'];
export const ISSUES = 'tests/fixtures/issues-recorded.json';
const ISSUE_URL = /^https:\/\/github\.com\/shahvatsalofficial\/evalsutra\/issues\/\d+$/;
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const text = v => typeof v === 'string' && v.trim().length > 0 && v.length <= 600;
const safePath = p => typeof p === 'string' && /^[\w./-]+$/.test(p) && !p.startsWith('/') && !posix.normalize(p).startsWith('..');
const isFile = (root, p) => safePath(p) && existsSync(join(root, p)) && statSync(join(root, p)).isFile();

function load(root, rel, errors) {
  if (!isFile(root, rel)) { errors.push(`missing ${rel}`); return null; }
  try { return readJsonFile(root, rel); } catch { errors.push(`${rel} is not valid JSON`); return null; }
}

function rows(doc, key, rel, errors) {
  const list = doc?.[key];
  if (!Array.isArray(list) || !list.length) { if (doc) errors.push(`${rel}: ${key} must be a non-empty list`); return []; }
  const seen = new Set();
  for (const r of list) {
    if (!ID.test(String(r?.id))) errors.push(`${rel}: bad id ${r?.id}`);
    if (seen.has(r?.id)) errors.push(`${rel}: duplicate id ${r.id}`);
    seen.add(r?.id);
  }
  return list.filter(r => r && typeof r === 'object');
}

function need(r, fields, rel, errors) {
  for (const f of fields) if (!text(r[f])) errors.push(`${rel} ${r.id}: missing ${f}`);
}

export function cliFacts(root) {
  const src = readText(root, 'packages/cli/evalsutra.mjs');
  const help = /const HELP = \{([\s\S]*?)\n\};/.exec(src)?.[1] ?? '';
  const commands = new Set([...help.matchAll(/^\s+'?([a-z][a-z0-9-]*)'?:\s+'/gm)].map(m => m[1]));
  const codes = new Set([...(/^\/\/ Exit codes: (.*)$/m.exec(src)?.[1] ?? '').matchAll(/(?:^|, )(\d+) /g)].map(m => Number(m[1])));
  return { commands, codes };
}

export function cliMentions(s) {
  const commands = [...s.matchAll(/\bevalsutra ([a-z][a-z0-9-]*)/g)].map(m => m[1]);
  const codes = [...s.matchAll(/\bexit(?: code)?s? ((?:\d+(?:, | or | and )?)+)/gi)].flatMap(m => m[1].match(/\d+/g).map(Number));
  return { commands, codes };
}

function checkMentions(where, s, cli, errors) {
  const { commands, codes } = cliMentions(s);
  for (const c of commands) if (!cli.commands.has(c)) errors.push(`${where}: unknown command ${c}`);
  for (const c of codes) if (!cli.codes.has(c)) errors.push(`${where}: unknown exit code ${c}`);
}

export function limitItems(md) {
  const items = [];
  let inside = false;
  for (const line of md.split('\n')) {
    const h = /^#{1,6}\s+(.*)$/.exec(line);
    if (h) { inside = /\blimits?\b|\blimitations?\b/i.test(h[1]); continue; }
    const li = inside && /^\s*(?:[-*]|\d+\.)\s+(.*\S)/.exec(line);
    if (li) items.push(li[1]);
  }
  return items;
}

export function checkGaps(root, issues, cli, errors) {
  const rel = 'data/gaps.json';
  const doc = load(root, rel, errors);
  if (!doc) return;
  if (JSON.stringify(doc.sources) !== JSON.stringify(SOURCES)) errors.push(`${rel}: sources must be ${SOURCES.join(', ')}`);
  const gaps = rows(doc, 'gaps', rel, errors);
  const known = new Set(issues.map(i => i.url));
  for (const g of gaps) {
    need(g, ['missing', 'why', 'workaround', 'issue'], rel, errors);
    if (g.planned !== 'yes' && g.planned !== 'no') errors.push(`${rel} ${g.id}: planned must be yes or no`);
    const { file, quote } = g.source || {};
    if (!SOURCES.includes(file)) errors.push(`${rel} ${g.id}: missing or unknown source file`);
    else if (!text(quote)) errors.push(`${rel} ${g.id}: missing source quote`);
    else if (!isFile(root, file) || !readText(root, file).includes(quote)) errors.push(`${rel} ${g.id}: quoted sentence not found in ${file}`);
    if (text(g.issue) && (!ISSUE_URL.test(g.issue) || !known.has(g.issue))) errors.push(`${rel} ${g.id}: issue ${g.issue} is not a recorded issue`);
    if (text(g.workaround)) checkMentions(`${rel} ${g.id}`, g.workaround, cli, errors);
  }
  for (const file of SOURCES) {
    if (!isFile(root, file)) { errors.push(`missing ${file}`); continue; }
    const items = limitItems(readText(root, file));
    if (!items.length) errors.push(`${file}: no limits heading with items`);
    for (const item of items) if (!gaps.some(g => g.source?.file === file && text(g.source.quote) && item.includes(g.source.quote))) errors.push(`${file}: limit has no gap entry: ${item}`);
  }
}

export function svgProblems(svg) {
  const out = [];
  if (!/<title[^>]*>[^<]+<\/title>/.test(svg)) out.push('missing title');
  if (!/<desc[^>]*>[^<]+<\/desc>/.test(svg)) out.push('missing desc');
  if (/<script|<foreignObject|\son[a-z]+\s*=|javascript:/i.test(svg)) out.push('contains script');
  const rest = svg.replace('xmlns="http://www.w3.org/2000/svg"', '');
  if (/(?:xlink:)?href\s*=|url\(\s*['"]?(?!#)|@import|https?:|\/\//i.test(rest)) out.push('contains external link');
  const w = Number(/<svg[^>]*\swidth="(\d+)"/.exec(svg)?.[1]);
  if (!(w > 0 && w <= 360)) out.push('wider than 360 px');
  return out;
}

export function checkFlowSet(root, cli, errors) {
  const rel = 'data/flows.json';
  const flows = rows(load(root, rel, errors), 'flows', rel, errors);
  for (const id of FLOW_IDS) if (!flows.some(f => f.id === id)) errors.push(`${rel}: missing flow ${id}`);
  for (const f of flows) {
    need(f, ['title', 'description', 'source'], rel, errors);
    if (!isFile(root, f.source)) { errors.push(`${rel} ${f.id}: missing source ${f.source}`); continue; }
    let chart;
    try { chart = parseMermaid(readText(root, f.source)); } catch (e) { errors.push(`${f.source}: ${e.message}`); continue; }
    const labels = [...chart.nodes, ...chart.groups.flatMap(g => [g, ...g.nodes])].map(n => n.label).concat(chart.edges.map(e => e.label));
    for (const l of labels) checkMentions(f.source, l, cli, errors);
    if (f.id === 'results') {
      const shown = new Set(labels.flatMap(l => cliMentions(l).codes));
      for (const c of cli.codes) if (!shown.has(c)) errors.push(`${f.source}: exit code ${c} is not explained`);
    }
    const svg = svgPath(f.id);
    if (!isFile(root, svg)) { errors.push(`missing ${svg}`); continue; }
    for (const p of svgProblems(readText(root, svg))) errors.push(`${svg}: ${p}`);
  }
}

const runs = new Map();
export function runScenario(root, s, inputs) {
  const key = JSON.stringify([s.command, ...inputs.map(a => readText(root, a))]);
  if (!runs.has(key)) {
    const args = s.command.split(' ').slice(1);
    const r = spawnSync(process.execPath, [join(REPO_ROOT, 'packages/cli/evalsutra.mjs'), ...args], { cwd: root, encoding: 'utf8', timeout: 30000 });
    runs.set(key, { code: r.status, out: `${r.stdout}${r.stderr}` });
  }
  return runs.get(key);
}

export function checkScenarios(root, cli, errors) {
  const rel = 'data/scenarios.json';
  const list = rows(load(root, rel, errors), 'scenarios', rel, errors);
  if (list.length && (list.length < 4 || list.length > 6)) errors.push(`${rel}: need 4 to 6 scenarios`);
  for (const s of list) {
    const before = errors.length;
    need(s, ['who', 'problem', 'command', 'expected', 'output'], rel, errors);
    if (!Number.isInteger(s.exitCode)) errors.push(`${rel} ${s.id}: missing exitCode`);
    else if (!cli.codes.has(s.exitCode)) errors.push(`${rel} ${s.id}: unknown exit code ${s.exitCode}`);
    if (errors.length > before) continue;
    const args = s.command.split(' ');
    if (args[0] !== 'evalsutra' || !cli.commands.has(args[1])) { errors.push(`${rel} ${s.id}: unknown command ${args[1]}`); continue; }
    if (args.some(a => a === '--network' || a === '--consent' || a === '--out' || a === '--history')) { errors.push(`${rel} ${s.id}: scenario must be offline and read-only`); continue; }
    const inputs = args.filter(a => /\.(json|jsonl)$/.test(a));
    if (!inputs.length || inputs.some(a => !isFile(root, a))) { errors.push(`${rel} ${s.id}: scenario needs recorded fixture files`); continue; }
    checkMentions(`${rel} ${s.id}`, s.expected, cli, errors);
    const r = runScenario(root, s, inputs);
    if (r.code !== s.exitCode) errors.push(`${rel} ${s.id}: exited ${r.code}, expected ${s.exitCode}`);
    if (!r.out.includes(s.output)) errors.push(`${rel} ${s.id}: output lacks ${s.output}`);
  }
}

export function checkIndex(root, errors) {
  const rel = 'data/site/index.json';
  const doc = load(root, rel, errors);
  if (!doc) return;
  const path = (key, p, optional = false) => {
    if (optional && p === 'NOT_AVAILABLE') return;
    if (!isFile(root, p)) errors.push(`${rel}: ${key} path ${p} does not exist`);
  };
  for (const k of ['gaps', 'scenarios', 'flowDefinitions', 'faq']) path(k, doc[k]);
  for (const k of ['benchmarks', 'compare']) path(k, doc[k], true);
  const flows = rows(doc, 'flows', rel, errors);
  for (const f of flows) for (const k of ['mermaid', 'svg', 'text']) path(`${f.id}.${k}`, f[k]);
  for (const id of FLOW_IDS) if (!flows.some(f => f.id === id)) errors.push(`${rel}: missing flow ${id}`);
}

export function checkFlows(root) {
  const errors = [];
  if (!isFile(root, 'packages/cli/evalsutra.mjs')) return ['missing packages/cli/evalsutra.mjs'];
  const cli = cliFacts(root);
  if (!cli.commands.size || !cli.codes.size) return ['NOT_RUN: CLI commands or exit codes not found'];
  const issues = load(root, ISSUES, errors)?.issues || [];
  checkGaps(root, issues, cli, errors);
  checkFlowSet(root, cli, errors);
  checkScenarios(root, cli, errors);
  checkIndex(root, errors);
  if (!isFile(root, 'README.md')) errors.push('missing README.md');
  if (errors.length) return errors;
  for (const s of staleOutputs(root, buildFlows(root))) errors.push(`stale ${s}: run node scripts/build-flows.mjs`);
  const readme = blockOf(readText(root, 'README.md'), 'flows-and-gaps') || '';
  const page = isFile(root, PAGE) ? readText(root, PAGE) : '';
  for (const g of readJsonFile(root, 'data/gaps.json').gaps) if (!readme.includes(g.issue) || !page.includes(g.issue)) errors.push(`gap ${g.id} missing from README or Pages`);
  return errors;
}

export function liveIssues(root, run = spawnSync) {
  const r = run('gh', ['issue', 'list', '-R', 'shahvatsalofficial/evalsutra', '--state', 'all', '--limit', '500', '--json', 'url,state'], { encoding: 'utf8' });
  if (r.status !== 0) return ['gap issues: NOT_RUN'];
  const live = new Map(JSON.parse(r.stdout).map(i => [i.url, i.state]));
  return readJsonFile(root, 'data/gaps.json').gaps.map(g => `gap ${g.id}: ${live.get(g.issue) || 'MISSING'} ${g.issue}`);
}

if (isMain(import.meta.url)) {
  const root = rootFromEnv();
  if (process.argv.includes('--live')) console.log(liveIssues(root).join('\n'));
  else finishCheck('flows', checkFlows(root));
}
