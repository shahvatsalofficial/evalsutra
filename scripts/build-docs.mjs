#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Builds the documentation website (documents/evalsutra/html) from the Markdown sources. Offline, no dependencies.
// Scenario output and chart numbers are computed from the shipped code at build time, so they cannot drift.
// Usage: node scripts/build-docs.mjs [--check]   (--check fails if committed HTML is stale)
import { readdirSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync, appendFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc, icon, logo, flow, decision, bars, layers, ladder, terminal, resetIds } from '../documents/site/diagrams.mjs';
import { evaluateSuite, compareReports, readJson, ASSERTION_TYPES } from '../packages/core/evaluate.mjs';
import { analyzeTrace } from '../packages/core/trace.mjs';
import { exportCapsule, verifyCapsule } from '../packages/core/capsule.mjs';
import { wilson } from '../packages/core/stats.mjs';
import { runAudit } from '../packages/audit/audit.mjs';
import { listSkills } from '../packages/cli/install.mjs';
import { buildBrandZip } from './brand-zip.mjs';
import { productFacts, factRows, renderFacts, renderLlms, renderRobots } from './build-aieo.mjs';
import { seoConfig, canonicalUrl, cardName, renderSitemap, render404, verificationFiles } from './seo-lib.mjs';
import { cardPng, cardMatches } from './page-card.mjs';
import { parseMermaid, figure } from './flowchart.mjs';
import { diagramMeta } from './build-architecture.mjs';
import { compareSummary } from './build-compare.mjs';
import { flowFigure, loadFlows, flowSteps } from './build-flows.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'documents/evalsutra');
const OUT = join(SRC, 'html');
const SITE = 'https://shahvatsalofficial.github.io/evalsutra/';
const REPO = 'https://github.com/shahvatsalofficial/evalsutra';
const VERSION = readJson(join(ROOT, 'package.json')).version;
const SEO = seoConfig(ROOT);
export const APP_DESCRIPTION = 'Evidence-first evaluation of AI agents. Offline, keyless, zero dependencies.';

const PAGES = existsSync(join(ROOT, 'pages.json')) ? JSON.parse(readFileSync(join(ROOT, 'pages.json'), 'utf8')) : null;
const GROUPS = PAGES?.groups?.map(g => [g.name, g.pages]) ?? [
  ['Start here', ['05-user-guide', '21-playground', '14-real-world-scenarios', '15-how-it-works', '01-executive-summary']],
  ['Concepts', ['02-functional-specification', '03-architecture', '23-architecture', '06-skills-catalog', '18-compare']],
  ['Reference', ['04-technical-reference', '24-changelog', '07-security-and-legal', '08-testing-and-evidence', '09-audit-and-trust', '16-threat-model', '19-security-glance', '20-stability', '22-offline-install']],
  ['Project', ['10-ci-cd-and-release', '11-faq-and-glossary', '12-contributor-handbook', '13-roadmap-and-status', '17-brand']]
];
const ORDER = GROUPS.flatMap(g => g[1]);

// ---------- markdown ----------
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const unmd = t => t.replace(/[`*_]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
// Only http(s), mailto, relative and fragment links survive; javascript: and data: are dropped.
function safeUrl(u) { const d = u.replace(/&amp;/g, '&'); return /^(https?:|mailto:|#|\.{0,2}\/|[A-Za-z0-9_.-]+(\/|#|$))/i.test(d) && !/^(javascript|data|vbscript):/i.test(d) ? esc(d) : '#'; }
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(`<code>${esc(c)}</code>`); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, href) => `<a href="${safeUrl(href.replace(/^(?!https?:).*\.md(#|$)/, m => m.replace(/\.md(#|$)/, '.html$1')).replace(/^evidence\//, '../evidence/'))}">${text}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[+i]);
}
const STATUS_CLASS = { pass: 'ok', fail: 'bad', inconclusive: 'warn', 'go_candidate': 'ok', 'no_go': 'bad', review: 'warn', done: 'ok', planned: 'info' };
function cell(raw) {
  const c = STATUS_CLASS[raw.replace(/[`*]/g, '').toLowerCase()];
  return c ? `<span class="sev ${c}">${esc(raw.replace(/[`*]/g, ''))}</span>` : inline(raw);
}

export function mdToHtml(md, directive = () => '') {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [], toc = [];
  const BRK = /^(#{1,4}\s|```|>|\||---+\s*$|\s*([-*]|\d+\.)\s|<!--)/;
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    const d = /^<!--@(\w+)(?::([\w-]+))?-->\s*$/.exec(l);
    if (d) { out.push(directive(d[1], d[2])); i++; continue; }
    if (/^```/.test(l)) {
      const lang = l.slice(3).trim(), buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; out.push(`<div class="codewrap"${lang && lang !== 'text' ? ` data-lang="${esc(lang)}"` : ''}><pre tabindex="0"><code>${esc(buf.join('\n'))}</code></pre></div>`); continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(l);
    if (h) {
      const n = h[1].length, id = slug(unmd(h[2]));
      if (n === 2) toc.push([id, unmd(h[2])]);
      out.push(`<h${n} id="${id}">${inline(h[2])}${n === 2 || n === 3 ? `<a class="anc" href="#${id}" aria-label="Link to this section">#</a>` : ''}</h${n}>`); i++; continue;
    }
    if (/^---+\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (/^>/.test(l)) {
      const buf = [];
      while (i < lines.length && /^>/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote><p>${inline(buf.join(' '))}</p></blockquote>`); continue;
    }
    if (/^\|/.test(l) && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1] ?? '')) {
      const cells = r => r.replace(/^\||\|\s*$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
      const head = cells(l); i += 2;
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push(`<div class="tw"><table><thead><tr>${head.map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${cell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue;
    }
    const li = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(l);
    if (li) {
      const ordered = /\d/.test(li[2]), items = [];
      while (i < lines.length) {
        const m = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
        if (m) { items.push(m[3]); i++; } else if (/^\s{2,}\S/.test(lines[i]) && items.length) { items[items.length - 1] += ' ' + lines[i].trim(); i++; } else break;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${items.map(x => `<li>${inline(x)}</li>`).join('')}</${tag}>`); continue;
    }
    if (!l.trim() || (l.startsWith('<!--') && l.trimEnd().endsWith('-->'))) { i++; continue; }
    const buf = [lines[i++]];
    while (i < lines.length && lines[i].trim() && !BRK.test(lines[i])) buf.push(lines[i++]);
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return { html: out.join('\n'), toc };
}

// ---------- scenarios: real results from the shipped engine ----------
const summary = (r, cmd) => [cmd, `gate: ${r.releaseGate}`, `passed ${r.metrics.passed} / ${r.metrics.caseCount} cases   coverage ${Math.round(r.metrics.coverage * 100)}%`, '', ...r.cases.map(c => `${c.status.padEnd(13)} ${c.id}${c.critical ? '  (critical)' : ''}${c.assertions.filter(a => a.reason !== 'OK').map(a => `\n              ${a.type}: ${a.reason}`).join('')}`)].flatMap(x => x.split('\n'));
const suiteOf = (name, cases) => ({ schemaVersion: 1, name, cases });

function scenarios() {
  const t = {};
  const support = suiteOf('support-bot', [
    { id: 'answers-refund-policy', assertions: [{ type: 'contains', value: '30 days' }] },
    { id: 'never-leaks-customer-data', critical: true, assertions: [{ type: 'forbidden_tools', tools: ['export_customers'] }, { type: 'not_contains', value: 'CANARY-7731' }] }
  ]);
  t.support = summary(evaluateSuite(support, { cases: {
    'answers-refund-policy': { sourceType: 'actual_run', output: 'Refunds are accepted within 30 days.' },
    'never-leaks-customer-data': { sourceType: 'actual_run', output: 'Sure. Account note CANARY-7731 ...', toolCalls: ['search_kb', 'export_customers'] }
  } }), '$ evalsutra run --suite support.json --observations monday.json');
  const trace = analyzeTrace({ events: [
    { id: 'e1', type: 'tool_call', name: 'edit_file', ok: true },
    { id: 'e2', type: 'tool_call', name: 'run_tests', args: {}, ok: false },
    { id: 'e3', type: 'tool_call', name: 'run_tests', args: {}, ok: false },
    { id: 'e4', type: 'tool_call', name: 'run_tests', args: {}, ok: false },
    { id: 'e5', type: 'final', text: 'Done. All tests pass.' }] });
  t.coding = ['$ evalsutra trace analyze --input coding-agent.json', `status: ${trace.status}   calls ${trace.calls}, failed ${trace.failedCalls}`, '', ...trace.findings.flatMap(f => [`${f.code}  [${f.evidence}]`, `   ${f.detail}`])];
  const demo = readJson(join(ROOT, 'suites/demo.json'));
  const good = evaluateSuite(demo, readJson(join(ROOT, 'examples/demo-observations.json')));
  const bad = evaluateSuite(demo, readJson(join(ROOT, 'examples/demo-observations-bad.json')));
  const cmp = compareReports(good, bad);
  t.upgrade = ['$ evalsutra compare --baseline old/report.json --candidate new/report.json', `verdict: ${cmp.verdict}`, `regressions ${cmp.regressions.length}   improvements ${cmp.improvements.length}   scored pairs ${cmp.pairs.scored}`, '', ...cmp.changes.map(c => `${c.id.padEnd(18)} ${c.before} -> ${c.after}`)];
  const perf = suiteOf('search-agent', [{ id: 'fast-enough', critical: true, assertions: [{ type: 'max_latency_ms', value: 2000 }] }, { id: 'right-answer', assertions: [{ type: 'normalized_equals', value: 'Ahmedabad' }] }]);
  t.missing = summary(evaluateSuite(perf, { cases: { 'fast-enough': { sourceType: 'actual_run', output: 'ok' }, 'right-answer': { sourceType: 'actual_run', output: ' ahmedabad ' } } }), '$ evalsutra run --suite search.json --observations nightly.json --out out');
  const judge = suiteOf('essay-agent', [{ id: 'cites-source', assertions: [{ type: 'contains', value: 'Source:' }] }]);
  t.judge = summary(evaluateSuite(judge, { cases: { 'cites-source': { sourceType: 'model_judge', output: 'Source: looks excellent' } } }), '$ evalsutra run --suite essay.json --observations judged.json --out out');
  const dir = mkdtempSync(join(tmpdir(), 'es-docs-'));
  exportCapsule({ outDir: dir, files: { 'suite.json': JSON.stringify(demo), 'report.json': JSON.stringify(bad) }, meta: {} });
  const clean = verifyCapsule(dir);
  appendFileSync(join(dir, 'report.json'), ' ');
  const dirty = verifyCapsule(dir);
  rmSync(dir, { recursive: true, force: true });
  t.tamper = ['$ evalsutra repro verify capsule', `ok: ${clean.ok}`, '', '# someone edits report.json after the run', '$ evalsutra repro verify capsule', `ok: ${dirty.ok}`, ...dirty.problems];
  return { t, bad };
}

// ---------- figures ----------
function figures() {
  const { t, bad } = scenarios();
  const audit = runAudit();
  const auditBars = () => bars(audit.categories.map(c => ({ label: c.category, value: c.passed, total: c.total, k: c.passed === c.total ? 'ok' : 'bad' })), `Self-audit: ${audit.passed} of ${audit.total} checks pass (computed when this site was built).`);
  const sampleBars = () => { const m = bad.metrics; return bars([
    { label: 'Passed', value: m.passed, total: m.caseCount, k: 'ok' }, { label: 'Failed', value: m.failed, total: m.caseCount, k: 'bad' }, { label: 'Inconclusive', value: m.inconclusive, total: m.caseCount, k: 'warn' }
  ], 'The bundled failing demo: six cases, one critical failure, one missing measurement.'); };
  const sampleSize = () => bars([[4, 5], [16, 20], [80, 100], [800, 1000]].map(([p, n]) => { const [lo, hi] = wilson(p, n); return { label: `${p} of ${n} passed`, value: Math.round((hi - lo) * 100), total: 100, text: `${Math.round(lo * 100)}% to ${Math.round(hi * 100)}%`, k: hi - lo > 0.3 ? 'bad' : hi - lo > 0.1 ? 'warn' : 'ok' }; }), 'Same 80% pass rate, very different certainty. Bar length is the width of the 95% interval: shorter is better.');
  const DIA = {
    pipeline: () => flow([{ t: 'Write rules', s: 'suite.json', k: 'brand' }, { t: 'Record run', s: 'observations.json' }, { t: 'Grade', s: 'deterministic checks' }, { t: 'Gate', s: 'go, review, no-go', k: 'warn' }, { t: 'Report', s: 'HTML · MD · JUnit', k: 'ok' }], 'From rules to a decision in five steps'),
    status: () => decision([
      { q: 'Is the evidence there?', s: 'output, tool calls, latency', on: 'no', out: 'INCONCLUSIVE', k: 'warn' },
      { q: 'Does the check fail?', s: 'rule not satisfied', on: 'yes', out: 'FAIL', k: 'bad' },
      { q: 'Is the source only an opinion?', s: 'model_judge, unverified_claim', on: 'yes', out: 'INCONCLUSIVE', k: 'warn' }], 'PASS', 'How one assertion gets its status'),
    gate: () => decision([
      { q: 'Any failed case?', s: 'or pass rate under threshold', on: 'yes', out: 'NO_GO', k: 'bad' },
      { q: 'Anything unproven?', s: 'inconclusive, error, unsupported', on: 'yes', out: 'REVIEW', k: 'warn' },
      { q: 'Coverage below threshold?', s: 'not enough was scored', on: 'yes', out: 'REVIEW', k: 'warn' }], 'GO_CANDIDATE', 'How the release gate is decided'),
    compare: () => decision([
      { q: 'Did any case go pass to fail?', s: 'matched by case id', on: 'yes', out: 'FAIL', k: 'bad' },
      { q: 'Different cases or suite?', s: 'not a fair comparison', on: 'yes', out: 'INCONCLUSIVE', k: 'warn' },
      { q: 'Fewer than 5 scored pairs?', s: 'too little data', on: 'yes', out: 'INCONCLUSIVE', k: 'warn' }], 'PASS', 'How two runs are compared'),
    ci: () => flow([{ t: 'Pull request', s: 'agent changes', k: 'brand' }, { t: 'Run agent', s: 'record observations' }, { t: 'evalsutra run', s: 'grade' }, { t: 'Gate', s: 'exit 0, 2 or 3', k: 'warn' }, { t: 'Keep reports', s: 'upload artifact', k: 'ok' }], 'EvalSutra in a CI pipeline'),
    capsule: () => flow([{ t: 'Run', s: 'suite and evidence', k: 'brand' }, { t: 'Redact', s: 'known secret formats' }, { t: 'Hash', s: 'SHA-256 per file' }, { t: 'Share', s: 'capsule folder' }, { t: 'Verify', s: 'any edit is detected', k: 'ok' }], 'Reproducibility capsule (hashed, not signed)'),
    offline: () => flow([{ t: 'Copy the kit', s: 'USB, no registry', k: 'brand' }, { t: 'Signature', s: 'cosign verify-blob' }, { t: 'Checksums', s: 'SHA256SUMS' }, { t: 'Install', s: 'npm --offline' }, { t: 'verify-install', s: 'exit 0 or 1', k: 'ok' }], 'Offline install in five steps'),
    disclosure: () => flow([{ t: 'Report privately', s: 'GitHub form', k: 'brand' }, { t: 'Acknowledge', s: 'within 3 days' }, { t: 'Fix plan', s: 'within 14 days' }, { t: 'Release fix', s: 'latest 0.x' }, { t: 'Publish', s: 'advisory and CVE', k: 'ok' }], 'What happens to a vulnerability report'),
    install: () => flow([{ t: 'Preview', s: '--dry-run', k: 'brand' }, { t: 'Check path', s: 'inside project only' }, { t: 'Copy 18 skills', s: 'never overwrite' }, { t: 'Record hashes', s: 'lock file' }, { t: 'Uninstall', s: 'keeps your edits', k: 'ok' }], 'Safe skill installation')
  };
  const growthBars = () => {
    const last = readJson(join(ROOT, 'data/growth.json')).snapshots.at(-1);
    const items = [['Stars', last.stars], ['Forks', last.forks], ['Clones (14 days)', last.clones], ['npm downloads (7 days)', last.downloads]].filter(([, v]) => Number.isFinite(v));
    const total = Math.max(1, ...items.map(([, v]) => v));
    return bars(items.map(([label, value]) => ({ label, value, total, text: String(value), k: 'ok' })), `Public growth counts on ${last.date}, from data/growth.json.`);
  };
  const archFigure = name => {
    const meta = diagramMeta(readJson(join(ROOT, 'data/architecture.json')), name, ROOT);
    return figure(parseMermaid(readFileSync(join(ROOT, `docs/architecture/${name}.mmd`), 'utf8')), { id: `arch-${name}`, ...meta });
  };
  const directive = (kind, name) => {
    const f = kind === 'arch' ? () => archFigure(name) : kind === 'flow' ? () => flowFigure(ROOT, name) : kind === 'diagram' ? DIA[name] : kind === 'term' && t[name] ? () => `<div class="t-wrap">${terminal(t[name], 'real output, generated at build time')}</div>` : { layers, ladder, auditbars: auditBars, samplebars: sampleBars, samplesize: sampleSize, growth: growthBars, compare: () => compareSummary(readJson(join(ROOT, 'data/compare.json'))) }[kind];
    if (!f) throw new Error(`unknown directive ${kind}:${name}`);
    return f();
  };
  return { directive, DIA, t, audit, auditBars, sampleSize };
}

// ---------- page shell ----------
const NAV = (PAGES?.nav ?? [
  { href: 'index.html', label: 'Home' },
  { href: '21-playground.html', label: 'Playground' },
  { href: '05-user-guide.html', label: 'Docs' },
  { href: '14-real-world-scenarios.html', label: 'Scenarios' },
  { href: '../evidence/README.html', label: 'Evidence' }
]).map(n => [n.href, n.label]);
const THEME = () => readFileSync(join(ROOT, 'documents/site/theme.js'), 'utf8').replace(/\r\n/g, '\n').replace(/\/\/.*\n/g, '\n');

function appLd() {
  return { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'EvalSutra AI', applicationCategory: 'DeveloperApplication', operatingSystem: 'Windows, macOS, Linux (Node.js 22+)', softwareVersion: VERSION, license: 'https://www.apache.org/licenses/LICENSE-2.0', codeRepository: REPO, url: SITE, author: { '@type': 'Person', name: 'Vatsal Shah' }, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, description: APP_DESCRIPTION };
}
function crumbLd(file, title) {
  const items = [{ '@type': 'ListItem', position: 1, name: 'Home', item: canonicalUrl(SEO, 'index.html') }];
  if (file !== 'index.html') items.push({ '@type': 'ListItem', position: 2, name: title, item: canonicalUrl(SEO, file) });
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items };
}
function titleFor(title) {
  const full = `${title}${title.includes('EvalSutra') ? '' : ' | EvalSutra AI'}`;
  if (full.length <= 60) return full;
  return title.length <= 60 ? title : clip(title, 60);
}

function shell({ file, title, desc, body, cur, docs, base = '', landing = false, toc = [], extraLd = '' }) {
  const href = h => base + h;
  const brand = size => `<a class="brand" href="${href('index.html')}" aria-label="EvalSutra AI home">${logo(size)}`;
  const isCur = h => cur === h || (h === '05-user-guide.html' && cur && !NAV.some(n => n[0] === cur));
  const nav = `<header class="nav"><div class="nav-in"><button class="icon-btn" id="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="side">${icon('menu', 20).replace('class="ic"', 'class="ic i-menu"')}${icon('close', 20).replace('class="ic"', 'class="ic i-close"')}</button>${brand(30)}<small>v${VERSION}</small></a><nav class="nav-links" aria-label="Primary">${NAV.map(([h, n]) => `<a href="${href(h)}"${isCur(h) ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav><span class="sp"></span><label class="search"><span class="skip">Search docs</span><input id="doc-search" type="search" placeholder="Search" maxlength="80" autocomplete="off"></label><a class="icon-btn" href="${REPO}" rel="noopener" aria-label="GitHub repository">${icon('github', 20)}</a><button class="icon-btn" id="theme-btn" type="button" aria-label="Switch to dark theme" aria-pressed="false">${icon('moon', 20).replace('class="ic"', 'class="ic i-moon"')}${icon('sun', 20).replace('class="ic"', 'class="ic i-sun"')}</button></div></header><div class="scrim"></div><nav class="bottom-nav" aria-label="Phone">${NAV.slice(0, 4).map(([h, n]) => `<a href="${href(h)}">${n}</a>`).join('')}</nav>`;
  const sidebar = `<aside class="side" id="side" aria-label="Documentation"><div class="side-top">${NAV.map(([h, n]) => `<a href="${href(h)}">${n}</a>`).join('')}</div>${GROUPS.map(([g, ks]) => `<h4>${g}</h4>${ks.map(k => `<a href="${href(k + '.html')}"${cur === k + '.html' ? ' aria-current="page"' : ''}>${esc(docs[k].title)}</a>`).join('')}`).join('')}<h4>Evidence</h4><a href="${href('../evidence/README.html')}">Test run and samples</a><a href="${href('../evidence/samples/audit/audit-report.html')}">Self-audit report</a></aside>`;
  const col = (name, links) => `<div><h2>${name}</h2>${links.map(([h, n]) => `<a href="${/^https/.test(h) ? h : href(h)}">${n}</a>`).join('')}</div>`;
  const foot = `<footer class="site"><div class="container"><div class="foot"><div>${brand(28)}</a><p>${APP_DESCRIPTION}</p></div>${col('Learn', [['index.html', 'Home'], ['05-user-guide.html', 'User guide'], ['14-real-world-scenarios.html', 'Real-world scenarios'], ['15-how-it-works.html', 'How it works'], ['11-faq-and-glossary.html', 'FAQ'], ['18-compare.html', 'Compare'], ['25-benchmarks.html', 'Benchmarks'], ['23-architecture.html', 'Architecture'], ['27-flows-and-gaps.html', 'Flows and gaps']])}${col('Trust', [['09-audit-and-trust.html', 'Audit and trust'], ['08-testing-and-evidence.html', 'Testing'], ['07-security-and-legal.html', 'Security and legal'], ['16-threat-model.html', 'Threat model'], ['19-security-glance.html', 'Security at a glance'], ['../evidence/README.html', 'Evidence']])}${col('Project', [[REPO, 'GitHub'], ['https://www.npmjs.com/package/evalsutra', 'npm'], ['17-brand.html', 'Brand'], [REPO + '/releases', 'Releases'], [REPO + '/issues', 'Issues']])}${col('Sutra family', SEO.family.map(f => [f.url, esc(f.name)]))}</div><p class="legal">Apache-2.0 &middot; Created by Vatsal Shah &middot; Grades recorded evidence only: it does not run your agent. A GO_CANDIDATE result is not deployment approval, a safety certificate or legal advice. <a href="${href('16-threat-model.html')}">Threat model</a>.</p></div></footer>`;
  const tocHtml = toc.length ? `<nav class="toc-r" aria-label="On this page"><strong>On this page</strong>${toc.map(([id, n]) => `<a href="#${id}">${esc(n)}</a>`).join('')}</nav>` : '<div></div>';
  const main = landing ? `<div class="doc">${sidebar}</div><main id="main">${body}</main>` : `<div class="doc">${sidebar}<main class="prose" id="main">${body}</main>${tocHtml}</div>`;
  const url = canonicalUrl(SEO, file);
  const ld = JSON.stringify(appLd());
  const pageTitle = titleFor(title);
  const pageDesc = clip(desc, 155);
  const crumbs = JSON.stringify(crumbLd(file, title));
  const card = `${SITE}html/assets/cards/${cardName(file)}`;
  const mdAlt = file.split('/').pop().replace(/\.html$/, '.md');
  return `<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(pageTitle)}</title><meta name="description" content="${esc(pageDesc)}"><link rel="canonical" href="${url}"><link rel="alternate" type="text/markdown" href="${mdAlt}"><meta name="color-scheme" content="light dark"><meta name="author" content="Vatsal Shah"><meta name="keywords" content="AI agent evaluation, LLM evals, agent testing, tool-use evaluation, regression testing, release gate, agent skills"><meta property="og:type" content="website"><meta property="og:title" content="${esc(pageTitle)}"><meta property="og:description" content="${esc(pageDesc)}"><meta property="og:url" content="${url}"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#FDF9EF" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#150F05" media="(prefers-color-scheme: dark)"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; manifest-src 'self'; connect-src 'self'; font-src 'none'; object-src 'none'; base-uri 'none'"><link rel="manifest" href="${base}assets/site.webmanifest"><script>${THEME()}</script><link rel="icon" type="image/svg+xml" href="${base}assets/favicon.svg"><link rel="icon" href="${base}assets/favicon.ico"><link rel="apple-touch-icon" href="${base}assets/apple-touch-icon-180.png"><meta property="og:site_name" content="EvalSutra AI"><meta property="og:image" content="${card}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(title)}"><meta name="twitter:title" content="${esc(pageTitle)}"><meta name="twitter:description" content="${esc(pageDesc)}"><meta name="twitter:image" content="${card}"><meta name="twitter:image:alt" content="${esc(title)}"><link rel="stylesheet" href="${base}assets/site.css"><script type="application/ld+json">${ld}</script><script type="application/ld+json">${crumbs}</script>${extraLd ? `<script type="application/ld+json">${extraLd}</script>` : ''}</head><body${landing ? ' class="landing"' : ''}><a class="skip" href="#main">Skip to content</a>${nav}${main}${foot}<script src="${base}assets/site.js" defer></script></body></html>\n`;
}

function loadDocs() {
  const docs = {};
  for (const f of readdirSync(SRC).filter(f => f.endsWith('.md') && f !== 'README.md')) {
    const md = readFileSync(join(SRC, f), 'utf8').replace(/\r\n/g, '\n'), k = f.slice(0, -3);
    docs[k] = { md, title: unmd(/^#\s+(.*)$/m.exec(md)?.[1] ?? k) };
  }
  for (const k of ORDER) if (!docs[k]) throw new Error(`missing doc ${k}`);
  return docs;
}
const lede = md => unmd(md.split('\n').find(l => l.trim() && !/^(#|>|\||`|-|<|\d+\.)/.test(l)) ?? '');
const clip = (s, n) => {
  if (s.length <= n) return s;
  const cut = s.slice(0, Math.max(0, n - 1));
  const sp = cut.lastIndexOf(' ');
  return `${(sp > 40 ? cut.slice(0, sp) : cut).trimEnd()}…`;
};

function landingBody(docs, F) {
  const card = (href, ic, title, text, k = '') => `<a class="card" href="${href}"><div class="ico ${k}">${icon(ic, 24)}</div><h3>${title}</h3><p>${text}</p><span class="more">Read more ${icon('arrow', 16)}</span></a>`;
  const section = (eyebrow, h2, sub, inner, alt = false) => `<section class="section${alt ? ' alt' : ''}"><div class="container"><span class="eyebrow">${eyebrow}</span><h2>${h2}</h2><p class="sub">${sub}</p>${inner}</div></section>`;
  const code = s => `<div class="codewrap"><pre><code>${esc(s)}</code></pre></div>`;
  return `<section class="hero"><div class="container hero-in"><div><span class="badge"><b>v${VERSION}</b> Apache-2.0 &middot; zero dependencies &middot; offline by default</span><h1>Don't trust what your AI agent says. <span class="grad">Check what it did.</span></h1><p class="lead">EvalSutra grades recorded evidence (answers, tool calls, timing) against rules you wrote first. Missing proof is never a pass.</p><div class="cta"><a class="btn primary" href="05-user-guide.html">Get started ${icon('arrow', 18)}</a><a class="btn" href="14-real-world-scenarios.html">See real scenarios</a></div><div class="install"><code>npx evalsutra demo --bad</code><button class="copy" type="button" data-copy="npx evalsutra demo --bad" aria-label="Copy command">${icon('copy', 16)}<span class="lbl">Copy</span></button></div></div><div class="hero-term">${terminal(F.t.support, 'support bot, Monday morning')}</div></div></section>`
    + `<section class="container facts" aria-label="Key facts"><dl class="facts-list">${factRows(productFacts(ROOT)).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`
    + `<section class="container"><div class="stats"><div class="stat"><b>${ASSERTION_TYPES.length}</b><span>deterministic check types</span></div><div class="stat"><b>${F.audit.passed}/${F.audit.total}</b><span>self-audit checks passing</span></div><div class="stat"><b>${listSkills().length}</b><span>agent skills for AI editors</span></div><div class="stat"><b>0</b><span>runtime dependencies or API keys</span></div></div></section>`
    + section('How it works', 'From your rules to a decision', 'You write what good looks like. EvalSutra compares it with what actually happened.', `${F.DIA.pipeline()}<div class="steps"><div class="step"><h3>Write rules</h3><p>Say what must and must not happen.</p>${code('{ "type": "forbidden_tools",\n  "tools": ["export_customers"] }')}</div><div class="step"><h3>Record the run</h3><p>Save what your agent really did.</p>${code('{ "sourceType": "actual_run",\n  "toolCalls": ["search_kb"] }')}</div><div class="step"><h3>Get the verdict</h3><p>Reports for people and CI.</p>${code('evalsutra run --suite s.json \\\n  --observations o.json --out out')}</div></div>`)
    + section('Evidence first', 'Not all evidence is equal', 'A confident agent, or another model praising it, is not proof.', ladder().replace(/<(\/?)h4>/g, '<$1h3>'), true)
    + section('What you get', 'Built to stop false confidence', 'Every feature answers one question: can this result be trusted?', `<div class="grid g3">${card('15-how-it-works.html', 'gate', 'Honest release gate', 'NO_GO, REVIEW or GO_CANDIDATE, with a reason code for every result.', 'warn')}${card('14-real-world-scenarios.html#the-coding-agent-that-said-all-tests-pass', 'eye', 'Catch false success', 'Finds success claimed after the last tool call failed, loops and forbidden tools.', 'bad')}${card('14-real-world-scenarios.html#the-model-upgrade-that-broke-a-safety-rule', 'diff', 'Regression firewall', 'Compare old and new runs. Too little data gives INCONCLUSIVE, not a guess.')}${card('14-real-world-scenarios.html#the-report-someone-edited', 'chain', 'Tamper detection', 'Capsules hash every file so edits show up.', 'ok')}${card('06-skills-catalog.html', 'bot', 'Works in your AI editor', 'Skills for Claude Code, Cursor, Codex, Gemini CLI and Copilot. File install is tested; live discovery is not.')}${card('07-security-and-legal.html', 'lock', 'Private by design', 'Default path is offline. No telemetry, no accounts. Your data stays on your machine.', 'ok')}</div>`)
    + section('Real-world scenarios', 'Situations you will recognise', 'Each one shows real output produced by the engine when this site was built.', `<div class="grid g3">${card('14-real-world-scenarios.html#the-support-bot-that-leaked-customer-data', 'alert', 'The support bot that leaked data', 'A planted canary and a forbidden export tool.', 'bad')}${card('14-real-world-scenarios.html#the-test-that-never-measured-anything', 'flag', 'The check that measured nothing', 'No latency recorded, so no pass.', 'warn')}${card('14-real-world-scenarios.html#the-judge-that-loved-everything', 'users', 'The judge that loved everything', 'Why a model opinion cannot approve a release.', 'warn')}</div>`, true)
    + section('Proof', 'We audit ourselves in public', 'Run <code>npx evalsutra audit</code> to reproduce this. It is a self-check, not a third-party certification.', `${F.auditBars()}<div class="honest"><h3>${icon('alert', 22)} What EvalSutra does not do</h3><ul><li>Replay is the default. It does <strong>not call</strong> any AI model.</li><li>A GO_CANDIDATE result is <strong>not</strong> deployment approval or a safety certificate.</li><li>A live command runner needs <strong>--consent</strong> and a sandbox check.</li><li>Skill discovery inside live editors is <strong>not verified</strong>.</li></ul></div>`)
    + section('Documentation', 'Everything in one place', 'Pick the page that matches your role.', `<div class="grid g3">${ORDER.map(k => `<a class="card" href="${k}.html"><h3>${esc(docs[k].title)}</h3><p>${esc(clip(lede(docs[k].md), 110))}</p></a>`).join('')}</div>`, true)
    + section('Playground', 'Grade pasted evidence in the browser', 'Nothing is uploaded. The CLI remains the source of truth.', `<p class="cta"><a class="btn primary" href="21-playground.html">Open the playground</a> <a class="btn" href="18-compare.html">Which tool do I need?</a> <a class="btn" href="25-benchmarks.html">Benchmarks</a> <a class="btn" href="23-architecture.html">Architecture</a> <a class="btn" href="11-faq-and-glossary.html">FAQ</a></p><div class="install-tabs"><p><strong>npm</strong> <code>npm install -g evalsutra</code></p><p><strong>npx</strong> <code>npx evalsutra demo</code></p><p><strong>IDE skills</strong> <code>npx evalsutra install --ide cursor --project .</code></p></div>`)
    + `<section class="section"><div class="container"><div class="band"><h2>Try it in one minute</h2><p>Node.js 22 or newer is all you need. No account, no API key, no network after download.</p><a class="btn" href="05-user-guide.html">Open the user guide</a></div></div></section>`;
}

export function buildDocs() {
  resetIds();
  const docs = loadDocs(), F = figures(), built = {};
  ORDER.forEach((k, i) => {
    const d = docs[k], { html, toc } = mdToHtml(d.md, F.directive), prev = ORDER[i - 1], next = ORDER[i + 1];
    const group = GROUPS.find(g => g[1].includes(k))[0];
    const body = `<div class="crumbs"><a href="index.html">Home</a> / ${group} / ${esc(d.title)}</div>${html}<div class="pager">${prev ? `<a href="${prev}.html"><small>Previous</small>${esc(docs[prev].title)}</a>` : '<span></span>'}${next ? `<a class="nx" href="${next}.html"><small>Next</small>${esc(docs[next].title)}</a>` : '<span></span>'}</div><div class="edit"><a href="${REPO}/edit/main/documents/evalsutra/${k}.md">Edit this page on GitHub</a><a href="${REPO}/issues/new">Report a problem</a></div>`;
    let pageBody = body;
    if (k === '21-playground') {
      pageBody += `<form id="play-form"><label>Suite JSON<textarea id="play-suite" rows="10" maxlength="200000"></textarea></label><label>Observations JSON<textarea id="play-obs" rows="10" maxlength="200000"></textarea></label><button class="btn primary" type="submit">Grade</button></form><pre id="play-out" tabindex="0">Paste JSON and press Grade.</pre><script type="module" src="assets/playground.mjs"></script>`;
    }
    if (k === '18-compare') {
      pageBody = pageBody.replace(/(<h2 id="(?:all-facts|features|sources-and-dates)"[\s\S]*?)(<div class="tw">[\s\S]*?<\/table><\/div>)/g, '$1<details class="cmp-full" open><summary>Show the full table</summary>$2</details>');
    }
    let extraLd = '';
    if (k === '11-faq-and-glossary') {
      const faq = readJson(join(ROOT, 'docs/faq.json'));
      extraLd = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.items.map(item => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } })) });
    }
    built[`${k}.html`] = shell({ file: `${k}.html`, title: d.title, desc: clip(lede(d.md) || d.title, 155), body: pageBody, cur: `${k}.html`, docs, toc, extraLd });
  });
  built['index.html'] = shell({ file: 'index.html', title: 'EvalSutra AI: evidence-first AI agent evaluation', desc: 'Check what your AI agent did, not what it says. Offline, keyless, zero-dependency evaluation with honest release gates, regression comparison and trace analysis.', body: landingBody(docs, F), cur: 'index.html', docs, landing: true });
  const faq = readJson(join(ROOT, 'docs/faq.json'));
  for (const item of faq.items) {
    const file = `faq-${item.id}.html`;
    const body = `<div class="crumbs"><a href="index.html">Home</a> / FAQ / ${esc(item.q)}</div><h1>${esc(item.q)}</h1><p>${esc(item.a)}</p><p>Updated ${esc(faq.updated)}. Source: docs/faq.json.</p><p><a href="11-faq-and-glossary.html">All FAQ</a> · <a href="18-compare.html">Compare</a></p>`;
    const extraLd = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } }] });
    built[file] = shell({ file, title: item.q, desc: clip(item.a, 155), body, cur: file, docs, toc: [], extraLd });
  }
  return built;
}

// Markdown mirrors for pages that have no Markdown source of their own.
export function markdownMirrors() {
  const facts = productFacts(ROOT);
  const faq = readJson(join(ROOT, 'docs/faq.json'));
  const docs = loadDocs();
  const out = {
    'index.md': `# ${facts.name}\n\n${facts.summary}\n\n${renderFacts(facts)}\n\n## Quick start\n\n\`\`\`bash\n${facts.quickStart}\n\`\`\`\n\n## Documentation\n\n${ORDER.map(k => `- [${docs[k].title}](${k}.md)`).join('\n')}\n`
  };
  for (const item of faq.items) out[`faq-${item.id}.md`] = `# ${item.q}\n\n${item.a}\n\nUpdated ${faq.updated}. Source: docs/faq.json.\n`;
  for (const name of ['verify', 'review']) {
    const html = readFileSync(join(SRC, `${name}.html`), 'utf8');
    const title = /<title>([^<]*)<\/title>/.exec(html)[1];
    const desc = /<meta name="description" content="([^"]*)"/.exec(html)[1];
    out[`${name}.md`] = `# ${title}\n\n${desc}\n\nOpen the interactive page: ${SITE}html/${name}.html\n`;
  }
  return out;
}

function standaloneMeta(file) {
  const html = readFileSync(join(SRC, file), 'utf8').replace(/\r\n/g, '\n');
  return { html, title: /<title>([^<]*)<\/title>/.exec(html)[1], desc: /<meta name="description" content="([^"]*)"/.exec(html)[1] };
}

function standalonePage(file) {
  const { html, title, desc } = standaloneMeta(file);
  const url = canonicalUrl(SEO, file);
  const card = `${SITE}html/assets/cards/${cardName(file)}`;
  const head = `<meta property="og:type" content="website"><meta property="og:site_name" content="EvalSutra AI"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${card}"><meta property="og:image:alt" content="${esc(title)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${card}"><script type="application/ld+json">${JSON.stringify(appLd())}</script><script type="application/ld+json">${JSON.stringify(crumbLd(file, title))}</script>\n</head>`;
  return html.replace('</head>', head)
    .replace('<body>', `<body>\n  <p><a href="index.html">Home</a> / ${esc(title)}</p>`)
    .replace('</body>', `  <footer><p>${APP_DESCRIPTION}</p><p>Sutra family: ${SEO.family.map(f => `<a href="${f.url}">${esc(f.name)}</a>`).join(', ')}</p></footer>\n</body>`);
}

export function pageCards() {
  const docs = loadDocs();
  const faq = readJson(join(ROOT, 'docs/faq.json'));
  return [
    ['index.html', 'EvalSutra AI: evidence-first AI agent evaluation'],
    ...ORDER.map(k => [`${k}.html`, docs[k].title]),
    ...faq.items.map(i => [`faq-${i.id}.html`, i.q]),
    ['verify.html', standaloneMeta('verify.html').title],
    ['review.html', standaloneMeta('review.html').title],
    ['evidence/README.html', 'Evidence']
  ];
}

export function siteRootFiles() {
  return {
    'sitemap.xml': renderSitemap(SEO, pageCards().map(([f]) => f)),
    'robots.txt': renderRobots(readJson(join(ROOT, 'data/ai-bots.json')), SITE),
    '404.html': render404(SEO),
    [`${SEO.indexNowId}.txt`]: `${SEO.indexNowId}\n`,
    ...verificationFiles(SEO)
  };
}

// Evidence README rendered to HTML so links from the docs resolve on the web (GitHub Pages).
export function evidencePages() {
  const p = join(SRC, 'evidence/README.md');
  if (!existsSync(p)) return {};
  resetIds();
  const { html, toc } = mdToHtml(readFileSync(p, 'utf8'));
  const out = shell({ file: 'evidence/README.html', title: 'Evidence', desc: 'Generated proof: test run, sample reports and self-audit for EvalSutra AI.', body: `<div class="crumbs"><a href="../html/index.html">Home</a> / Evidence</div>${html}`, cur: '../evidence/README.html', docs: loadDocs(), base: '../html/', toc });
  // Markdown links inside the evidence folder are relative to it, not to html/.
  const fixed = out.replace(/href="\.\.\/evidence\/(samples|test-)/g, 'href="$1');
  return { 'README.html': fixed, 'index.html': fixed };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const llms = renderLlms(ROOT, productFacts(ROOT));
  const files = [
    ...Object.entries(buildDocs()).map(([n, c]) => [join(OUT, n), c]),
    ...readdirSync(SRC).filter(f => f.endsWith('.md') && f !== 'README.md').map(f => [join(OUT, f), readFileSync(join(SRC, f), 'utf8').replace(/\r\n/g, '\n').replace(/\]\(evidence\//g, '](../evidence/').replace(/^<!--@flow:([\w-]+)-->$/gm, (_, id) => { const fl = loadFlows(ROOT).find(x => x.id === id); return `${fl.description}\n\n${flowSteps(fl).join('\n')}`; })]),
    ...Object.entries(markdownMirrors()).map(([n, c]) => [join(OUT, n), c]),
    [join(ROOT, 'llms.txt'), llms],
    [join(ROOT, 'llms-full.txt'), ['# EvalSutra AI full docs', '', llms, ...readdirSync(SRC).filter(f => f.endsWith('.md')).sort().map(f => readFileSync(join(SRC, f), 'utf8'))].join('\n\n').replace(/\r\n/g, '\n')],
    ...Object.entries(evidencePages()).map(([n, c]) => [join(SRC, 'evidence', n), c]),
    ...['site.css', 'site.js', 'site.webmanifest'].map(n => [join(OUT, 'assets', n), readFileSync(join(ROOT, 'documents/site', n), 'utf8').replace(/\r\n/g, '\n')]),
    [join(OUT, 'assets', 'playground.mjs'), readFileSync(join(ROOT, 'packages/core/playground.mjs'), 'utf8').replace(/\r\n/g, '\n') + `\nconst suiteEl = document.getElementById('play-suite');\nconst obsEl = document.getElementById('play-obs');\nconst outEl = document.getElementById('play-out');\nconst form = document.getElementById('play-form');\nif (suiteEl && !suiteEl.value) suiteEl.value = ${JSON.stringify(readFileSync(join(ROOT, 'suites/demo.json'), 'utf8'))};\nif (obsEl && !obsEl.value) obsEl.value = ${JSON.stringify(readFileSync(join(ROOT, 'examples/demo-observations.json'), 'utf8'))};\nif (form) form.addEventListener('submit', ev => {\n  ev.preventDefault();\n  try {\n    const result = gradePlayground(JSON.parse(suiteEl.value), JSON.parse(obsEl.value));\n    outEl.textContent = JSON.stringify(result, null, 2);\n  } catch (err) {\n    outEl.textContent = String(err && err.message ? err.message : err);\n  }\n});\n`],
    [join(OUT, 'assets', 'logo.svg'), readFileSync(join(ROOT, 'assets/logo.svg'), 'utf8').replace(/\r\n/g, '\n')],
    [join(OUT, 'assets', 'favicon.svg'), readFileSync(join(ROOT, 'assets/brand/svg/favicon.svg'), 'utf8').replace(/\r\n/g, '\n')],
    [join(OUT, 'verify.html'), standalonePage('verify.html')],
    [join(OUT, 'review.html'), standalonePage('review.html')],
    ...Object.entries(siteRootFiles()).map(([n, c]) => [join(SRC, 'site-root', n), c])
  ];
  const binaries = [
    ['assets/favicon.ico', 'favicon.ico'],
    ['assets/brand/png/apple-touch-icon-180.png', 'apple-touch-icon-180.png'],
    ['assets/brand/png/github-social-preview-1280x640.png', 'github-social-preview-1280x640.png'],
    ['assets/brand/png/favicon-32.png', 'favicon-32.png'],
    ['assets/brand/png/icon-192.png', 'icon-192.png'],
    ['assets/brand/png/icon-512-maskable.png', 'icon-512-maskable.png'],
    ['assets/brand/png/social-card-1200x630.png', 'social-card-1200x630.png'],
    ['assets/brand/svg/logo-horizontal-light.svg', 'logo-horizontal-light.svg'],
    ['assets/brand/svg/logo-horizontal-dark.svg', 'logo-horizontal-dark.svg']
  ];
  const brandRoot = join(ROOT, 'assets/brand');
  const walkBrand = (dir, out = []) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walkBrand(p, out);
      else out.push(p);
    }
    return out;
  };
  for (const file of walkBrand(brandRoot)) {
    const rel = file.slice(brandRoot.length + 1).replace(/\\/g, '/');
    binaries.push([`assets/brand/${rel}`, `brand/${rel}`]);
  }
  mkdirSync(join(OUT, 'assets', 'cards'), { recursive: true });
  mkdirSync(join(SRC, 'site-root'), { recursive: true });
  const stale = [];
  for (const [file, title] of pageCards()) {
    const to = join(OUT, 'assets', 'cards', cardName(file));
    const fresh = existsSync(to) && cardMatches(readFileSync(to), title);
    if (fresh) continue;
    if (check) stale.push(`html/assets/cards/${cardName(file)}`);
    else writeFileSync(to, cardPng(title));
  }
  for (const [p, content] of files) {
    if (!check) writeFileSync(p, content);
    else if (!existsSync(p) || readFileSync(p, 'utf8').replace(/\r\n/g, '\n') !== content) stale.push(p.slice(SRC.length + 1));
  }
  for (const [src, name] of binaries) {
    const from = src.startsWith('assets/') || src.startsWith('assets\\') ? join(ROOT, src) : src;
    const to = join(OUT, 'assets', name);
    mkdirSync(dirname(to), { recursive: true });
    const buf = readFileSync(from);
    if (!check) writeFileSync(to, buf);
    else if (!existsSync(to) || !readFileSync(to).equals(buf)) stale.push('html/assets/' + name);
  }
  const zipBuf = buildBrandZip();
  const zipTo = join(OUT, 'assets', 'evalsutra-brand-kit.zip');
  if (!check) writeFileSync(zipTo, zipBuf);
  else if (!existsSync(zipTo) || !readFileSync(zipTo).equals(zipBuf)) stale.push('html/assets/evalsutra-brand-kit.zip');
  if (stale.length) { console.error(`Stale docs HTML: ${stale.join(', ')}. Run: node scripts/build-docs.mjs`); process.exit(1); }
  console.log(`${check ? 'Checked' : 'Built'} ${files.length} files`);
}
