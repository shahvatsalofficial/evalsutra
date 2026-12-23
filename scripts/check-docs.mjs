#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fails when public docs drift from package.json, install scripts, or the test count.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(ROOT, p), 'utf8');
const pkg = JSON.parse(read('package.json'));
const errors = [];

const testFiles = readdirSync(join(ROOT, 'tests')).filter(f => f.endsWith('.test.mjs'));
let tests = 0;
for (const f of testFiles) tests += [...read(join('tests', f)).matchAll(/^test\(/gm)].length;

const status = read('docs/STATUS.md');
if (!status.includes(`v${pkg.version}`)) errors.push(`docs/STATUS.md missing v${pkg.version}`);
if (!status.includes(`${tests} tests`) && !status.includes(`${tests} pass`)) errors.push(`docs/STATUS.md missing test count ${tests}`);

const readme = read('README.md');
if (!readme.includes(`v${pkg.version}`)) errors.push(`README.md missing v${pkg.version}`);
if (!readme.includes('assets/brand/svg/logo-horizontal-light.svg')) errors.push('README.md missing Drive brand logo');
if (read('documents/evalsutra/04-technical-reference.md').includes('treated as acceptable')) errors.push('technical reference still says unspecified sourceType is acceptable');

if (!read('scripts/install.sh').includes('Node.js 22+')) errors.push('scripts/install.sh still names a Node version other than 22+');
if (read('scripts/install.sh').includes('Node.js 20')) errors.push('scripts/install.sh still says Node.js 20');

const changelog = read('CHANGELOG.md');
if ((changelog.match(/^## Unreleased/gm) || []).length !== 1) errors.push('CHANGELOG.md must have exactly one Unreleased heading');
if (!changelog.includes(`## ${pkg.version}`)) errors.push(`CHANGELOG.md missing ## ${pkg.version}`);

if (!read('llms.txt').includes(pkg.version) && !read('llms.txt').includes('evalsutra')) errors.push('llms.txt missing product identity');
if (!read('llms.txt').includes('11-faq-and-glossary.md')) errors.push('llms.txt missing FAQ');
if (read('documents/evalsutra/html/11-faq-and-glossary.html').includes('evalsutra/11-faq-and-glossary.html')) errors.push('FAQ canonical URL missing /html/');
if (read('ROADMAP.md').includes('18 automated tests')) errors.push('ROADMAP.md still says 18 automated tests');
if (!readme.includes('## Repository map')) errors.push('README.md missing Repository map');
if (!readme.includes('logo-horizontal-light.svg')) errors.push('README.md missing Drive brand logo');
if (read('documents/evalsutra/html/index.html').includes('logo-light') === false) errors.push('Pages HTML missing Drive horizontal logo');
if (read('documents/evalsutra/html/index.html').includes('assets/favicon.svg') === false) errors.push('Pages HTML missing favicon.svg');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`docs facts ok: version ${pkg.version}, ${tests} tests`);
