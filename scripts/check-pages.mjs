#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cliCommands, skillRows } from './build-reference.mjs';

const ROOT = resolve(process.env.EVALSUTRA_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'));
const errors = [];
const pagesPath = join(ROOT, 'pages.json');
if (!existsSync(pagesPath)) {
  console.error('missing pages.json');
  process.exit(1);
}
const inv = JSON.parse(readFileSync(pagesPath, 'utf8'));
const htmlDir = join(ROOT, 'documents/evalsutra/html');
const index = existsSync(join(htmlDir, 'index.html')) ? readFileSync(join(htmlDir, 'index.html'), 'utf8') : '';
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

if (!Array.isArray(inv.pages) || !inv.pages.length) errors.push('pages.json has no pages');
if (!Array.isArray(inv.nav) || !inv.nav.length) errors.push('pages.json has no nav');

for (const page of inv.pages || []) {
  const file = page.file;
  const abs = file.startsWith('../') ? join(ROOT, 'documents/evalsutra', file.slice(3)) : join(htmlDir, file);
  if (!existsSync(abs)) errors.push(`missing page ${file}`);
  if (page.nav) {
    const linked = (inv.nav || []).some(n => n.href === file) || index.includes(`href="${file}"`) || index.includes(`href="${file.replace('../', '')}"`);
    const sidebar = existsSync(join(htmlDir, '05-user-guide.html')) ? readFileSync(join(htmlDir, '05-user-guide.html'), 'utf8') : '';
    if (!linked && !sidebar.includes(`href="${file}"`) && file !== 'index.html') errors.push(`page not linked from nav: ${file}`);
  }
}

const tech = existsSync(join(ROOT, 'documents/evalsutra/04-technical-reference.md')) ? readFileSync(join(ROOT, 'documents/evalsutra/04-technical-reference.md'), 'utf8') : '';
for (const cmd of cliCommands()) {
  if (!tech.includes(`\`${cmd.name}\``) && !tech.includes(cmd.name)) errors.push(`CLI command missing from reference: ${cmd.name}`);
}
const skills = existsSync(join(ROOT, 'documents/evalsutra/06-skills-catalog.md')) ? readFileSync(join(ROOT, 'documents/evalsutra/06-skills-catalog.md'), 'utf8') : '';
for (const skill of skillRows()) {
  if (!skills.includes(skill.name)) errors.push(`skill folder missing from catalog: ${skill.name}`);
}
const changelog = existsSync(join(ROOT, 'documents/evalsutra/24-changelog.md')) ? readFileSync(join(ROOT, 'documents/evalsutra/24-changelog.md'), 'utf8') : '';
if (!changelog.includes(pkg.version)) errors.push(`changelog page missing version ${pkg.version}`);
if (!existsSync(join(htmlDir, '24-changelog.html'))) errors.push('missing changelog HTML');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`pages ok: ${inv.pages.length} pages`);
