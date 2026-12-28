#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-14: fail if safety-net docs, dispatch triggers, or named scripts drift.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(process.env.EVALSUTRA_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'));
const errors = [];
const read = p => existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), 'utf8') : '';

const maintaining = read('docs/maintaining.md');
if (!maintaining) errors.push('missing docs/maintaining.md');
for (const name of ['scripts/safety-net.mjs', 'scripts/automerge-policy.mjs', 'AUTOMERGE_ENABLED', 'workflow_dispatch']) {
  if (maintaining && !maintaining.includes(name)) errors.push(`docs/maintaining.md missing ${name}`);
}
for (const script of ['scripts/safety-net.mjs', 'scripts/automerge-policy.mjs', 'scripts/check-safety-net.mjs', 'scripts/publish-gate.mjs', 'scripts/publish-dry-run.mjs', 'scripts/safety-net-live.mjs']) {
  if (!existsSync(join(ROOT, script))) errors.push(`missing ${script}`);
}
for (const file of ['ci.yml', 'pages.yml', 'release.yml']) {
  const yml = read(`.github/workflows/${file}`);
  if (!yml) errors.push(`missing .github/workflows/${file}`);
  else if (!/workflow_dispatch:/.test(yml)) errors.push(`${file} missing workflow_dispatch`);
}
const safety = read('.github/workflows/safety-net.yml');
if (!safety) errors.push('missing .github/workflows/safety-net.yml');
else {
  if (!safety.includes('scripts/safety-net-live.mjs')) errors.push('safety-net.yml must call scripts/safety-net-live.mjs');
  if (!/schedule:/.test(safety)) errors.push('safety-net.yml missing schedule');
  if (!/workflow_dispatch:/.test(safety)) errors.push('safety-net.yml missing workflow_dispatch');
}
const publish = read('.github/workflows/publish.yml');
if (!publish.includes('scripts/publish-gate.mjs')) errors.push('publish.yml must call scripts/publish-gate.mjs');
const quality = read('.github/workflows/quality.yml');
if (!quality.includes('scripts/publish-dry-run.mjs')) errors.push('quality.yml missing publish dry-run');
if (!read('scripts/publish-dry-run.mjs').includes('npm') && !read('scripts/publish-dry-run.mjs').includes('publish')) errors.push('publish-dry-run.mjs missing publish');
if (!quality.includes('scripts/pages-extra.mjs')) errors.push('quality.yml missing Pages dry-run build');
const readme = read('README.md');
const pages = read('documents/evalsutra/10-ci-cd-and-release.md');
if (!readme.includes('How this repo is kept safe')) errors.push('README missing How this repo is kept safe');
if (!pages.includes('How this repo is kept safe')) errors.push('CI/CD page missing How this repo is kept safe');
if (!readme.includes('AUTOMERGE_ENABLED=false')) errors.push('README missing AUTOMERGE_ENABLED=false');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('safety net ok');
