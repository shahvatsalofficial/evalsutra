#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline: committed ruleset files. --live talks to GitHub and is report-only.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const live = process.argv.includes('--live');
const errors = [];

for (const file of ['main.json', 'tags.json']) {
  const path = join(ROOT, '.github/rulesets', file);
  if (!existsSync(path)) errors.push(`missing .github/rulesets/${file}`);
}

const main = existsSync(join(ROOT, '.github/rulesets/main.json'))
  ? JSON.parse(readFileSync(join(ROOT, '.github/rulesets/main.json'), 'utf8'))
  : { rules: [] };
const types = (main.rules ?? []).map(r => r.type);
for (const t of ['deletion', 'non_fast_forward', 'required_linear_history', 'pull_request']) {
  if (!types.includes(t)) errors.push(`main ruleset missing ${t}`);
}

if (live) {
  const repo = process.env.GITHUB_REPOSITORY || 'shahvatsalofficial/evalsutra';
  const r = spawnSync('gh', ['api', `repos/${repo}/rulesets`], { encoding: 'utf8' });
  if (r.status !== 0) errors.push(r.stderr || 'gh api rulesets failed');
  else {
    const listed = JSON.parse(r.stdout || '[]');
    if (!listed.some(x => x.name === 'protect-main')) errors.push('live ruleset protect-main missing');
    if (!listed.some(x => x.name === 'protect-release-tags')) errors.push('live ruleset protect-release-tags missing');
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(live ? 0 : 1);
}
console.log(live ? 'repo settings live check finished' : 'repo settings files ok');
if (live && errors.length) process.exitCode = 0;
