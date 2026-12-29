#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-76: lint launch posts, listings, share cards, trending, growth and the demo GIF.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buildLaunch, launchFacts, fill, REPORT_TYPES } from './build-launch.mjs';
import { rootFromEnv, readText, readJsonFile, staleOutputs, finishCheck, isMain } from './gen-lib.mjs';

export const HYPE = /\b(revolutionary|game[- ]chang\w*|blazing(ly)?|world[- ]class|best[- ]in[- ]class|unmatched|ultimate|cutting[- ]edge|groundbreaking|10x|insane(ly)?|magic(al)?|guaranteed|bulletproof|seamless(ly)?)\b/i;
export const UNETHICAL = /\b(buy(ing)? (github )?stars|star[- ]for[- ]star|swap stars|upvote (this|me|us)|please upvote|vote ring|sock ?puppet|fake accounts?)\b/i;

export function lintPost(post, facts) {
  const errors = [];
  const title = fill(post.title, facts);
  const body = fill(post.body, facts);
  if (title.length > post.titleLimit) errors.push(`${post.id}: title over ${post.titleLimit}`);
  if (body.length > post.limit) errors.push(`${post.id}: body over ${post.limit}`);
  const text = `${title}\n${body}`;
  const hype = HYPE.exec(text);
  if (hype) errors.push(`${post.id}: hype word "${hype[0]}"`);
  const bad = UNETHICAL.exec(text);
  if (bad) errors.push(`${post.id}: unethical growth text "${bad[0]}"`);
  if (!/\bI (built|made|am the author)\b/.test(body)) errors.push(`${post.id}: must say the author built the tool`);
  if (!/^https:\/\//.test(post.rules || '')) errors.push(`${post.id}: missing community rules link`);
  const allowed = new Set(Object.values(facts).map(String));
  const stripped = text.replace(/Apache-2\.0/g, '').replace(/https?:\/\/\S+/g, '');
  for (const num of stripped.match(/\d+(?:\.\d+)*/g) || []) {
    if (!allowed.has(num)) errors.push(`${post.id}: number ${num} is not in a data file`);
  }
  return errors;
}

export function checkLaunch(root) {
  const errors = [];
  for (const f of ['data/launch.json', 'data/trending.json', 'data/growth.json', 'benchmarks/results.json', 'package.json', 'README.md']) {
    if (!existsSync(join(root, f))) errors.push(`missing ${f}`);
  }
  if (errors.length) return errors;
  const facts = launchFacts(root);
  const launch = readJsonFile(root, 'data/launch.json');
  const ids = new Set(launch.posts.map(p => p.id));
  for (const need of ['show-hn', 'devto', 'linkedin', 'product-hunt']) if (!ids.has(need)) errors.push(`missing launch post ${need}`);
  if (!launch.posts.some(p => p.id.startsWith('reddit-'))) errors.push('missing Reddit launch post');
  for (const p of launch.posts) {
    try { errors.push(...lintPost(p, facts)); } catch (e) { errors.push(`${p.id}: ${e.message}`); }
  }
  const ethics = (launch.ethics || []).join(' ').toLowerCase();
  for (const word of ['bought stars', 'star-for-star', 'vote rings', 'fake accounts']) if (!ethics.includes(word)) errors.push(`ethics missing ${word}`);

  const kinds = new Set(launch.listings.map(l => l.kind));
  for (const k of ['awesome-list', 'directory', 'launch-site', 'newsletter', 'podcast']) if (!kinds.has(k)) errors.push(`listings missing ${k}`);
  for (const place of ['AlternativeTo', 'Product Hunt', 'StackShare']) if (!launch.listings.some(l => l.place === place)) errors.push(`listings missing ${place}`);
  for (const l of launch.listings) {
    if (!['ready', 'submitted', 'listed', 'declined'].includes(l.status)) errors.push(`${l.id}: bad status ${l.status}`);
    if (l.status === 'listed' && !/^https:\/\//.test(l.proof || '')) errors.push(`${l.id}: listed without proof URL`);
  }

  const trending = readJsonFile(root, 'data/trending.json');
  if (trending.topics.length !== 10) errors.push(`trending needs 10 topics, has ${trending.topics.length}`);
  for (const t of trending.topics) {
    if (!t.idea) errors.push(`trending ${t.id}: missing post idea`);
    if (!existsSync(join(root, 'documents/evalsutra', t.page || ''))) errors.push(`trending ${t.id}: missing answer page ${t.page}`);
  }

  const growth = readJsonFile(root, 'data/growth.json');
  if (!Array.isArray(growth.snapshots) || !growth.snapshots.length) errors.push('growth.json has no snapshots');
  for (const s of growth.snapshots || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date)) errors.push('growth snapshot bad date');
    for (const k of ['stars', 'forks', 'downloads']) if (!Number.isInteger(s[k]) || s[k] < 0) errors.push(`growth ${s.date}: bad ${k}`);
    if (s.clones !== null && (!Number.isInteger(s.clones) || s.clones < 0)) errors.push(`growth ${s.date}: bad clones`);
  }

  const cardDir = join(root, 'docs/brand/cards');
  const cards = existsSync(cardDir) ? readdirSync(cardDir) : [];
  for (const id of ['release', ...REPORT_TYPES.map(r => r[0])]) {
    if (!cards.includes(`${id}.svg`)) { errors.push(`missing share card ${id}`); continue; }
    const svg = readText(root, `docs/brand/cards/${id}.svg`);
    if (!svg.includes('width="1200" height="630"')) errors.push(`share card ${id} is not 1200x630`);
    if (!svg.includes(`${facts.correct}/${facts.cases}`)) errors.push(`share card ${id} missing benchmark numbers`);
  }
  const gif = join(root, 'docs/brand/demo.gif');
  if (!existsSync(gif)) errors.push('missing docs/brand/demo.gif');
  else if (statSync(gif).size >= 3 * 1024 * 1024) errors.push('demo GIF is 3 MB or larger');

  const readme = readText(root, 'README.md');
  if (!readme.includes('## First success in 60 seconds')) errors.push('README missing first success path');
  const wf = existsSync(join(root, '.github/workflows/refresh-data.yml')) ? readText(root, '.github/workflows/refresh-data.yml') : '';
  for (const job of ['growth', 'trending']) if (!wf.includes(`scripts/refresh-data.mjs ${job}`)) errors.push(`refresh-data.yml missing ${job}`);

  if (!errors.length) for (const f of staleOutputs(root, buildLaunch(root))) errors.push(`stale ${f}`);
  return errors;
}

if (isMain(import.meta.url)) finishCheck('launch', checkLaunch(rootFromEnv()));
