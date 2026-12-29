#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fails when README, Pages FAQ, or llms.txt drift from docs/faq.json.
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const faq = JSON.parse(readFileSync(join(ROOT, 'docs/faq.json'), 'utf8'));
const errors = [];
if (!Array.isArray(faq.items) || faq.items.length < 25) errors.push(`faq.json needs at least 25 items, got ${faq.items?.length ?? 0}`);
const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
const pages = readFileSync(join(ROOT, 'documents/evalsutra/11-faq-and-glossary.md'), 'utf8');
const llms = readFileSync(join(ROOT, 'llms.txt'), 'utf8');
for (const item of faq.items) {
  if (!item.q || !item.a) errors.push(`faq item missing q/a: ${item.id}`);
  const words = item.a.split(/\s+/).length;
  if (words > 60) errors.push(`faq answer over 60 words: ${item.id}`);
  if (words < 40) errors.push(`faq answer under 40 words: ${item.id}`);
  if (!pages.includes(item.q)) errors.push(`Pages FAQ missing question: ${item.q}`);
  if (!pages.includes(item.a)) errors.push(`Pages FAQ answer drifted: ${item.id}`);
  if (!llms.includes(item.q) && !llms.includes(item.id)) errors.push(`llms.txt missing FAQ id or question: ${item.id}`);
}
if (!readme.includes('docs/faq.json')) errors.push('README.md missing docs/faq.json');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`faq sync ok: ${faq.items.length} items`);
