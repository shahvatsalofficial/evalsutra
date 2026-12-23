#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const live = process.argv.includes('--live');
const errors = [];
const metaPath = join(ROOT, '.github/repo-metadata.json');
if (!existsSync(metaPath)) errors.push('missing .github/repo-metadata.json');
const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {};
if (!meta.description || meta.description.length > 350) errors.push('About text missing or over 350');
if (!/offline/i.test(meta.description || '')) errors.push('About text missing offline');
if (meta.homepage !== 'https://shahvatsalofficial.github.io/evalsutra/') errors.push('homepage must be GitHub Pages');
if (!Array.isArray(meta.topics) || meta.topics.length < 10 || meta.topics.length > 20) errors.push('topics count not in 10-20');
const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
if (!/^# EvalSutra AI/m.test(readme)) errors.push('README missing H1');
if (!readme.includes('npx evalsutra')) errors.push('README missing one-line install');
if (!existsSync(join(ROOT, 'assets/brand/png/github-social-preview-1280x640.png'))) errors.push('missing social preview 1280x640');
if (!existsSync(join(ROOT, 'CITATION.cff'))) errors.push('missing CITATION.cff');
if (!existsSync(join(ROOT, 'LICENSE'))) errors.push('missing LICENSE');
if (!existsSync(join(ROOT, 'SECURITY.md'))) errors.push('missing SECURITY.md');
if (!existsSync(join(ROOT, 'CONTRIBUTING.md'))) errors.push('missing CONTRIBUTING.md');

if (live) {
  const repo = process.env.GITHUB_REPOSITORY || 'shahvatsalofficial/evalsutra';
  const r = spawnSync('gh', ['api', `repos/${repo}`], { encoding: 'utf8' });
  if (r.status !== 0) errors.push(r.stderr || 'gh api repo failed');
  else {
    const liveRepo = JSON.parse(r.stdout);
    if (liveRepo.description !== meta.description) errors.push('live About text differs from repo-metadata.json');
    if (liveRepo.homepage !== meta.homepage) errors.push('live homepage differs');
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(live ? 0 : 1);
}
console.log(live ? 'discoverability live check finished' : 'discoverability files ok');
