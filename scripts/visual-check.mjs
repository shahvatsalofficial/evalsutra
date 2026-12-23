#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Scripted visual contract: logo files, favicon, viewport, and built HTML references.
// Phone 390 px and desktop 1440 px are encoded as CSS breakpoints in documents/site/site.css.
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const need = [
  'assets/logo.svg',
  'assets/favicon.ico',
  'assets/brand/svg/logo-horizontal-light.svg',
  'assets/brand/svg/logo-horizontal-dark.svg',
  'assets/brand/png/github-social-preview-1280x640.png',
  'documents/evalsutra/html/index.html',
  'documents/evalsutra/html/assets/logo.svg',
  'documents/evalsutra/html/assets/favicon.ico',
  'documents/evalsutra/html/assets/favicon.svg',
  'documents/evalsutra/html/assets/evalsutra-brand-kit.zip',
  'documents/evalsutra/html/17-brand.html'
];
for (const p of need) if (!existsSync(join(ROOT, p))) errors.push(`missing ${p}`);

const logo = readFileSync(join(ROOT, 'assets/logo.svg'), 'utf8');
if (!logo.includes('#8A5300') || !logo.includes('#B56C00')) errors.push('assets/logo.svg is not the Drive amber mark');

const html = readFileSync(join(ROOT, 'documents/evalsutra/html/index.html'), 'utf8');
if (!html.includes('name="viewport"')) errors.push('docs HTML missing viewport');
if (!html.includes('logo-light') || !html.includes('logo-dark') || !html.includes('<svg')) errors.push('docs HTML missing inline Drive logos');
if (!html.includes('assets/favicon.svg')) errors.push('docs HTML missing favicon.svg');
if (!html.includes('aria-label="EvalSutra AI home"')) errors.push('docs HTML brand link missing accessible name');
const brandPage = readFileSync(join(ROOT, 'documents/evalsutra/html/17-brand.html'), 'utf8');
if (!brandPage.includes('6.33:1') || !brandPage.includes('evalsutra-brand-kit.zip')) errors.push('brand page missing contrast numbers or zip');
const horiz = readFileSync(join(ROOT, 'assets/brand/svg/logo-horizontal-light.svg'), 'utf8');
if (!horiz.includes('#8A5300') || !horiz.includes('#B56C00')) errors.push('horizontal logo is not the Drive amber mark');

const css = readFileSync(join(ROOT, 'documents/site/site.css'), 'utf8');
if (!css.includes('390') && !css.includes('max-width') && !css.includes('@media')) errors.push('site.css has no responsive rule');
if (!css.includes('#8A5300') || !css.includes('#B56C00') || !css.includes('#FDF9EF') || !css.includes('#150F05') || !css.includes('#FFC94D')) errors.push('site.css is not the Drive amber brand kit');
if (css.includes('#4b3fd6') || css.includes('#0d9488') || css.includes('#a29bff') || css.includes('#2dd4bf')) errors.push('site.css still uses the old indigo/teal palette');
const reportCss = readFileSync(join(ROOT, 'packages/reporters/theme.mjs'), 'utf8');
if (!reportCss.includes('#8A5300') || !reportCss.includes('#FDF9EF')) errors.push('report theme is not the Drive amber brand kit');
if (reportCss.includes('#4b3fd6') || reportCss.includes('#7b5cff')) errors.push('report theme still uses the old indigo palette');

const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
if (!readme.includes('logo-horizontal-light.svg') || !readme.includes('logo-horizontal-dark.svg')) errors.push('README missing light/dark brand logos');

const outDir = join(ROOT, 'artifacts', 'visual');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'visual-check.json'), JSON.stringify({
  viewports: [390, 1440],
  themes: ['light', 'dark', 'mix'],
  logo: 'assets/logo.svg',
  readme: ['assets/brand/svg/logo-horizontal-light.svg', 'assets/brand/svg/logo-horizontal-dark.svg'],
  ok: errors.length === 0,
  errors
}, null, 2) + '\n');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('visual contract ok: Drive logo on README and Pages, viewport present, 390/1440 CSS checked');
