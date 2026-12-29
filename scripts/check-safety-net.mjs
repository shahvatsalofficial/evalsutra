#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-14: fail if safety-net docs, dispatch triggers, or named scripts drift from data/safety-net.json.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(process.env.EVALSUTRA_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'));
const errors = [];
const read = p => existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), 'utf8') : '';

let config = null;
try { config = JSON.parse(read('data/safety-net.json')); } catch { errors.push('missing or invalid data/safety-net.json'); }
config ??= { heading: 'How this repo is kept safe', dispatchWorkflows: [], scripts: [], promises: [] };

const maintaining = read('docs/maintaining.md');
if (!maintaining) errors.push('missing docs/maintaining.md');
for (const name of ['scripts/safety-net.mjs', 'scripts/automerge-policy.mjs', 'AUTOMERGE_ENABLED', 'workflow_dispatch']) {
  if (maintaining && !maintaining.includes(name)) errors.push(`docs/maintaining.md missing ${name}`);
}
for (const named of new Set(maintaining.match(/scripts\/[\w-]+\.mjs/g) || [])) {
  if (!existsSync(join(ROOT, named))) errors.push(`docs/maintaining.md names missing ${named}`);
}
for (const script of config.scripts) {
  if (!existsSync(join(ROOT, script))) errors.push(`missing ${script}`);
}
for (const file of config.dispatchWorkflows) {
  const yml = read(`.github/workflows/${file}`);
  if (!yml) errors.push(`missing .github/workflows/${file}`);
  else if (!/^\s+workflow_dispatch:/m.test(yml)) errors.push(`${file} missing workflow_dispatch`);
}
const safety = read('.github/workflows/safety-net.yml');
if (!safety) errors.push('missing .github/workflows/safety-net.yml');
else {
  for (const mode of ['catchup', 'redmain', 'postpublish']) {
    if (!safety.includes(`scripts/safety-net-live.mjs ${mode}`)) errors.push(`safety-net.yml must call scripts/safety-net-live.mjs ${mode}`);
  }
  if (!/schedule:/.test(safety)) errors.push('safety-net.yml missing schedule');
  if (safety.includes('workflow_run')) errors.push('safety-net.yml must not use workflow_run');
}
const ci = read('.github/workflows/ci.yml');
if (!ci.includes('scripts/safety-net-live.mjs redmain')) errors.push('ci.yml must call scripts/safety-net-live.mjs redmain after CI gate on main');
const publish = read('.github/workflows/publish.yml');
if (!publish.includes('scripts/publish-gate.mjs')) errors.push('publish.yml must call scripts/publish-gate.mjs');
const quality = read('.github/workflows/quality.yml');
if (!quality.includes('scripts/publish-dry-run.mjs')) errors.push('quality.yml missing publish dry-run');
if (!read('scripts/publish-dry-run.mjs').includes("'--offline'")) errors.push('publish-dry-run.mjs must run offline');
if (!quality.includes('npm pack --dry-run --json')) errors.push('quality.yml missing pack file list check');
if (!quality.includes('scripts/pages-extra.mjs')) errors.push('quality.yml missing Pages dry-run build');
const live = read('scripts/safety-net-live.mjs');
if (/--force|unpublish'/.test(live)) errors.push('safety-net-live.mjs must never force push or unpublish');
for (const [file, body] of [['README.md', read('README.md')], ['documents/evalsutra/10-ci-cd-and-release.md', read('documents/evalsutra/10-ci-cd-and-release.md')]]) {
  const at = body.indexOf(config.heading);
  if (at < 0) { errors.push(`${file} missing ${config.heading}`); continue; }
  const section = body.slice(at, at + 2000).split(/\n## |\n\*\*/)[0];
  for (const promise of config.promises) {
    if (!section.includes(promise)) errors.push(`${file} ${config.heading} section missing ${promise}`);
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('safety net ok');
