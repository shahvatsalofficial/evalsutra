#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const need = [
  'assets/brand/svg/logo-mark.svg',
  'assets/brand/svg/logo-horizontal-light.svg',
  'assets/brand/svg/logo-horizontal-dark.svg',
  'assets/brand/svg/favicon.svg',
  'assets/brand/png/favicon-16.png',
  'assets/brand/png/favicon-32.png',
  'assets/brand/png/favicon-64.png',
  'assets/brand/png/logo-mark-256.png',
  'assets/brand/png/icon-192.png',
  'assets/brand/png/icon-512-maskable.png',
  'assets/brand/png/social-card-1200x630.png',
  'assets/brand/png/github-social-preview-1280x640.png',
  'assets/brand/favicon.ico'
];
for (const p of need) if (!existsSync(join(ROOT, p))) errors.push(`missing ${p}`);
for (const p of need.filter(n => n.endsWith('.svg'))) {
  const svg = readFileSync(join(ROOT, p), 'utf8');
  if (/<script/i.test(svg) || /href="https?:/i.test(svg) || /xlink:href="https?:/i.test(svg)) errors.push(`${p}: external ref or script`);
}
const tokens = JSON.parse(readFileSync(join(ROOT, 'assets/brand/brand-tokens.json'), 'utf8'));
if (!JSON.stringify(tokens).includes('#8A5300')) errors.push('brand tokens missing ochre');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('brand ok: Drive kit files present, SVG has no script or remote href');
