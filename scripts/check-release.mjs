#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const plugin = JSON.parse(readFileSync(join(ROOT, '.claude-plugin/plugin.json'), 'utf8'));
const citation = readFileSync(join(ROOT, 'CITATION.cff'), 'utf8');
function versionFromTag(raw) {
  const t = String(raw ?? '').trim().replace(/^v/, '');
  return /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(t) ? t : '';
}
const tag = versionFromTag(process.argv[2] ?? process.env.RELEASE_TAG ?? process.env.GITHUB_REF_NAME ?? '');
const errors = [];
if (plugin.version !== pkg.version) errors.push(`plugin.json ${plugin.version} != package.json ${pkg.version}`);
if (!citation.includes(`version: ${pkg.version}`)) errors.push(`CITATION.cff missing version ${pkg.version}`);
if (tag && tag !== pkg.version) errors.push(`tag ${tag} != package.json ${pkg.version}`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`release metadata ok: ${pkg.version}${tag ? ` tag ${tag}` : ''}`);
