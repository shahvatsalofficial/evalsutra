#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findActionRefs } from './check-pinned-actions.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(ROOT, '.github/workflows');
const errors = [];
const need = ['ci.yml', 'quality.yml', 'security.yml', 'codeql.yml', 'visual.yml', 'scorecard.yml', 'pages.yml', 'release.yml', 'publish.yml', 'dependabot-automerge.yml', 'pr-title.yml', 'report-only.yml', 'safety-net.yml', 'refresh-data.yml', 'diagrams.yml'];
for (const n of need) if (!existsSync(join(dir, n))) errors.push(`missing workflow ${n}`);
for (const name of readdirSync(dir).filter(n => n.endsWith('.yml'))) {
  const body = readFileSync(join(dir, name), 'utf8');
  if (!/permissions:/.test(body)) errors.push(`${name}: missing permissions`);
  if (!/timeout-minutes:/.test(body) && name !== 'scorecard.yml') errors.push(`${name}: missing timeout-minutes`);
}
for (const r of findActionRefs(ROOT)) if (!r.pinned) errors.push(`${r.file}: action not SHA-pinned: ${r.spec}`);
const quality = readFileSync(join(dir, 'quality.yml'), 'utf8');
if (!quality.includes('actionlint')) errors.push('quality.yml missing actionlint');
if (!quality.includes('zizmor')) errors.push('quality.yml missing zizmor');
const security = readFileSync(join(dir, 'security.yml'), 'utf8');
if (!security.includes('osv-scanner')) errors.push('security.yml missing osv-scanner');
if (!security.includes('--x-exclude fixtures')) errors.push('security.yml OSV scan must exclude fixtures');
if (!security.includes('harden-runner')) errors.push('security.yml missing harden-runner');
const automerge = readFileSync(join(dir, 'dependabot-automerge.yml'), 'utf8');
if (automerge.includes('pull_request_target')) errors.push('automerge must not use pull_request_target');
if (!automerge.includes('dependabot/fetch-metadata@')) errors.push('automerge missing fetch-metadata');
if (!automerge.includes("github.event.pull_request.user.login == 'dependabot[bot]'")) errors.push('automerge must check pull_request.user.login, not github.actor');
if (automerge.includes("github.actor == 'dependabot[bot]'")) errors.push('automerge github.actor check is spoofable');
const reportOnly = readFileSync(join(dir, 'report-only.yml'), 'utf8');
if (!reportOnly.includes('scripts/report-only-issue.mjs')) errors.push('report-only.yml must call scripts/report-only-issue.mjs');
if (reportOnly.includes("--jq '")) errors.push('report-only.yml must not use single-quoted jq');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('workflows ok');
