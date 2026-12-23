#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Brand kit contract: Drive file count, SVG safety, tokens, Pages brand page, planted-bad.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const planted = process.argv.includes('--planted-bad');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

export function svgProblems(svg, label = 'svg') {
  const errors = [];
  if (!/<svg[\s>]/i.test(svg)) errors.push(`${label}: not an SVG`);
  if (/<script/i.test(svg) || /href="https?:/i.test(svg) || /xlink:href="https?:/i.test(svg)) errors.push(`${label}: external ref or script`);
  if (/<text[\s>]/i.test(svg) || /font-family=/i.test(svg)) errors.push(`${label}: text is not outlines`);
  return errors;
}

export function checkBrand(root = ROOT) {
  const errors = [];
  const brand = join(root, 'assets/brand');
  const files = walk(brand);
  if (files.length !== 67) errors.push(`brand kit file count ${files.length} != 67`);
  const need = [
    'assets/brand/svg/logo-mark.svg',
    'assets/brand/svg/logo-horizontal-light.svg',
    'assets/brand/svg/logo-horizontal-dark.svg',
    'assets/brand/svg/favicon.svg',
    'assets/brand/svg/logo-mark-mono.svg',
    'assets/brand/png/favicon-16.png',
    'assets/brand/png/favicon-32.png',
    'assets/brand/png/favicon-48.png',
    'assets/brand/png/favicon-64.png',
    'assets/brand/png/logo-mark-256.png',
    'assets/brand/png/icon-192.png',
    'assets/brand/png/icon-512-maskable.png',
    'assets/brand/png/apple-touch-icon-180.png',
    'assets/brand/png/social-card-1200x630.png',
    'assets/brand/png/github-social-preview-1280x640.png',
    'assets/brand/favicon.ico',
    'assets/brand/brand-tokens.json',
    'assets/brand/brand-tokens.css',
    'assets/brand/brand-kit.html',
    'assets/brand/README.md'
  ];
  for (const p of need) if (!existsSync(join(root, p))) errors.push(`missing ${p}`);
  for (const file of files.filter(f => f.endsWith('.svg'))) {
    errors.push(...svgProblems(readFileSync(file, 'utf8'), file.slice(root.length + 1)));
  }
  const tokens = JSON.parse(readFileSync(join(root, 'assets/brand/brand-tokens.json'), 'utf8'));
  const blob = JSON.stringify(tokens);
  for (const hex of ['#8A5300', '#B56C00', '#FFE6A3', '#FFC94D', '#1D1608', '#FDF9EF', '#150F05', '#F8F0DD']) {
    if (!blob.includes(hex)) errors.push(`brand tokens missing ${hex}`);
  }
  const mark = readFileSync(join(root, 'assets/brand/svg/logo-mark.svg'), 'utf8');
  if (!mark.includes('#8A5300') || !mark.includes('#B56C00') || !mark.includes('M24 15H14V49H24')) errors.push('logo-mark.svg is not the Drive amber mark');
  const fav = readFileSync(join(root, 'assets/brand/svg/favicon.svg'), 'utf8');
  if (!fav.includes('M44 17H20V47H44')) errors.push('favicon.svg is not the small E drawing');
  const page = existsSync(join(root, 'documents/evalsutra/html/17-brand.html'))
    ? readFileSync(join(root, 'documents/evalsutra/html/17-brand.html'), 'utf8')
    : '';
  if (page) {
    for (const needle of ['6.33:1', 'evalsutra-brand-kit.zip', 'favicon.svg', 'logo-light', 'Mix']) {
      if (!page.includes(needle)) errors.push(`brand page missing ${needle}`);
    }
  }
  const home = existsSync(join(root, 'documents/evalsutra/html/index.html'))
    ? readFileSync(join(root, 'documents/evalsutra/html/index.html'), 'utf8')
    : '';
  if (home) {
    if (!home.includes('assets/favicon.svg')) errors.push('home missing favicon.svg');
    if (!home.includes('logo-light') || !home.includes('<svg')) errors.push('home missing inline theme logo');
    if (!home.includes('site.webmanifest')) errors.push('home missing web manifest');
    if (!home.includes('twitter:card')) errors.push('home missing twitter card');
  }
  const zip = join(root, 'documents/evalsutra/html/assets/evalsutra-brand-kit.zip');
  if (!existsSync(zip)) errors.push('missing brand kit zip');
  return errors;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (planted) {
    const bad = svgProblems('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'planted');
    if (!bad.length) {
      console.error('planted-bad did not fail');
      process.exit(1);
    }
    console.error(bad.join('\n'));
    process.exit(1);
  }
  const errors = checkBrand();
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log('brand ok: 67 Drive kit files, SVG outlines, brand page, favicon, zip');
}
