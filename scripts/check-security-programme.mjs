#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Keeps the public security promises true: security.txt, the "Security at a glance" page and its proof
// links, badges, response times, support policy and the Best Practices answers file.
//   default   offline and deterministic: no clock, no network (blocking in pull requests)
//   --live    report-only lines about the served security.txt and Best Practices registration; exit 0
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REQUIRED_ITEMS } from './security-page-judge.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'shahvatsalofficial/evalsutra';
const SITE = 'https://shahvatsalofficial.github.io/evalsutra/';
const SECURITY_TXT_URL = `${SITE}.well-known/security.txt`;
const BEST_PRACTICES_URL = `https://www.bestpractices.dev/projects.json?url=${encodeURIComponent(`https://github.com/${REPO}`)}`;
const PAGE = 'documents/evalsutra/19-security-glance.md';
const DAY = 86_400_000;
const SCORECARD_BADGE = `https://api.scorecard.dev/projects/github.com/${REPO}/badge`;
const BEST_PRACTICES_BADGE = /^https:\/\/www\.bestpractices\.dev\/projects\/\d+\/badge$/;
const BADGE_PREFIXES = [
  `https://github.com/${REPO}/actions/workflows/`,
  'https://img.shields.io/npm/v/evalsutra.svg',
  'https://img.shields.io/badge/license-Apache--2.0-',
  'https://img.shields.io/badge/node-%3E%3D22-',
  'https://img.shields.io/badge/dependencies-0-'
];

const field = (text, name) => new RegExp(`^${name}:[ \\t]*(\\S.*)$`, 'm').exec(text)?.[1].trim();

function checkSecurityTxt(txt, released, errors) {
  if (field(txt, 'Contact') !== `https://github.com/${REPO}/security/advisories/new`) errors.push('security.txt: Contact must be the private advisory form');
  if (field(txt, 'Canonical') !== SECURITY_TXT_URL) errors.push('security.txt: Canonical must be the Pages URL');
  if (!field(txt, 'Policy')?.endsWith('/SECURITY.md')) errors.push('security.txt: Policy must point at SECURITY.md');
  const expires = field(txt, 'Expires') ?? '';
  const ahead = (Date.parse(expires) - Date.parse(released)) / DAY;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(expires) || !(ahead > 30 && ahead <= 366)) {
    errors.push(`security.txt: Expires must be 31 to 366 days after the release date ${released}, got "${expires}"`);
  }
}

function checkPage(root, page, errors) {
  const rows = new Map();
  for (const line of page.split('\n')) {
    const cells = line.split('|').map(c => c.trim());
    if (cells.length >= 5) rows.set(cells[1], cells[cells.length - 2]);
  }
  for (const item of REQUIRED_ITEMS) {
    if (!rows.has(item)) errors.push(`page: missing item "${item}"`);
    else if (!/\]\((https:\/\/|[\w.-]+\.md)[^)]*\)/.test(rows.get(item))) errors.push(`page: "${item}" has no proof link`);
  }
  const local = new RegExp(`\\]\\(https://github\\.com/${REPO}/(?:blob|tree)/main/([^)#]+)`, 'g');
  for (const m of page.matchAll(local)) if (!existsSync(join(root, m[1]))) errors.push(`page: proof link to a missing file ${m[1]}`);
}

function checkBadges(root, page, readme, errors) {
  const status = JSON.parse(readFileSync(join(root, '.github/bestpractices-status.json'), 'utf8'));
  const badgeRe = /https:\/\/(?:www\.)?bestpractices\.(?:dev|coreinfrastructure\.org)\/projects\/(\d+)\/badge/g;
  const bp = [...`${readme}\n${page}`.matchAll(badgeRe)].map(m => Number(m[1]));
  const readmeBp = [...readme.matchAll(badgeRe)].map(m => Number(m[1]));
  if (status.registered) {
    if (!readmeBp.length || readmeBp.some(id => id !== status.id) || bp.some(id => id !== status.id)) errors.push(`Best Practices badge ${status.id} must be shown, and no other`);
  } else {
    if (bp.length) errors.push('Best Practices badge shown but the project is not registered');
    if (!/\| OpenSSF Best Practices badge \| Not registered/.test(page)) errors.push('page must say the Best Practices badge is not registered');
  }
  const images = [...readme.matchAll(/!\[[^\]]*\]\((https?:[^)\s]+)\)/g)].map(m => m[1]);
  if (!images.includes(SCORECARD_BADGE)) errors.push('README is missing the live Scorecard badge');
  for (const url of images) {
    if (url !== SCORECARD_BADGE && !BEST_PRACTICES_BADGE.test(url) && !BADGE_PREFIXES.some(p => url.startsWith(p))) errors.push(`README badge is not on the real-badge list: ${url}`);
  }
  const floor = JSON.parse(readFileSync(join(root, '.github/scorecard-floor.json'), 'utf8'));
  const scores = [...page.matchAll(/Scorecard (\d+\.\d)\b/g)].map(m => Number(m[1]));
  if (!scores.length || scores.some(s => s !== floor.score)) errors.push(`page Scorecard score must equal the recorded score ${floor.score}`);
}

function checkPolicy(root, page, errors) {
  const policy = readFileSync(join(root, 'SECURITY.md'), 'utf8');
  for (const [name, text] of [['SECURITY.md', policy], ['page', page]]) {
    for (const needle of ['3 days', '14 days', '90 days']) if (!text.toLowerCase().includes(needle)) errors.push(`${name}: missing "${needle}"`);
    if (!/latest 0\.x/i.test(text)) errors.push(`${name}: missing which releases get fixes`);
    if (!/Request CVE/.test(text)) errors.push(`${name}: missing the CVE request step`);
  }
  const ci = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
  const matrix = [...(/node: \[([^\]]+)\]/.exec(ci)?.[1] ?? '').matchAll(/\d+/g)].map(m => m[0]);
  const said = `Node ${matrix.slice(0, -1).join(', ')} and ${matrix.at(-1)}`;
  if (matrix.length < 2 || !policy.includes(said) || !page.includes(said)) errors.push(`SECURITY.md and the page must name the Node versions CI tests (${said})`);
}

function checkAnswers(root, errors) {
  const answers = JSON.parse(readFileSync(join(root, '.bestpractices.json'), 'utf8'));
  const keys = Object.keys(answers).filter(k => k.endsWith('_status'));
  if (!keys.length) errors.push('.bestpractices.json has no answers');
  for (const key of keys) {
    const id = key.slice(0, -'_status'.length);
    if (!['Met', 'Unmet', 'N/A', '?'].includes(answers[key])) errors.push(`.bestpractices.json: ${id} has an unknown status`);
    else if (answers[key] !== '?' && !String(answers[`${id}_justification`] ?? '').trim()) errors.push(`.bestpractices.json: ${id} needs a justification`);
  }
}

export function checkProgramme(root) {
  const errors = [];
  try {
    const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n');
    const released = /^date-released:\s*(\S+)/m.exec(read('CITATION.cff'))?.[1];
    const page = read(PAGE);
    checkSecurityTxt(read('documents/evalsutra/security.txt'), released, errors);
    if (!/upload-pages-artifact@[0-9a-f]{40}[^\n]*\n\s+with:\n(?:\s+\S.*\n)*?\s+include-hidden-files: true/.test(read('.github/workflows/pages.yml'))) {
      errors.push('pages.yml: upload-pages-artifact needs include-hidden-files: true or /.well-known/ is not served');
    }
    checkPage(root, page, errors);
    checkBadges(root, page, read('README.md'), errors);
    checkPolicy(root, page, errors);
    checkAnswers(root, errors);
  } catch (err) {
    errors.push(`NOT_RUN: ${err.message}`);
  }
  return errors;
}

async function fetchText(fetchImpl, url) {
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  if (text.length > 100_000) throw new Error('response too large');
  return text;
}

export async function liveReport({ fetchImpl = globalThis.fetch, now = new Date() } = {}) {
  const lines = [];
  try {
    const expires = Date.parse(field(await fetchText(fetchImpl, SECURITY_TXT_URL), 'Expires') ?? '');
    if (!Number.isFinite(expires)) lines.push('NOT_RUN: served security.txt has no Expires date');
    else lines.push(expires - now.getTime() < 30 * DAY ? 'WARN: served security.txt expires within 30 days or has expired' : 'security.txt served, more than 30 days before expiry');
  } catch (err) {
    lines.push(`NOT_RUN: security.txt ${err.message}`);
  }
  try {
    const projects = JSON.parse(await fetchText(fetchImpl, BEST_PRACTICES_URL));
    const id = Number(projects[0]?.id);
    const recorded = JSON.parse(readFileSync(join(ROOT, '.github/bestpractices-status.json'), 'utf8'));
    if (!projects.length) lines.push('Best Practices: not registered');
    else if (recorded.registered && recorded.id === id) lines.push(`Best Practices: registered as ${id} (${recorded.badge_level})`);
    else lines.push(`Best Practices: registered as ${id}; update .github/bestpractices-status.json and add the badge`);
  } catch (err) {
    lines.push(`NOT_RUN: bestpractices ${err.message}`);
  }
  return lines;
}

export function main(argv, { log = console.log, error = console.error, fetchImpl, now } = {}) {
  if (argv.includes('--live')) return liveReport({ fetchImpl, now }).then(lines => { log(lines.join('\n')); return 0; });
  const at = argv.indexOf('--root');
  const errors = checkProgramme(at >= 0 ? resolve(String(argv[at + 1])) : ROOT);
  if (errors.length) { error(errors.join('\n')); return 1; }
  log(`security programme ok: ${REQUIRED_ITEMS.length} items with proof links, badges and security.txt consistent`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
