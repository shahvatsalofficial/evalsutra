#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const faq = JSON.parse(readFileSync(join(ROOT, 'docs/faq.json'), 'utf8'));
const errors = [];
const hype = /\b(revolutionary|best-in-class|world-class|guarantee|always wins)\b/i;
if (!faq.updated) errors.push('faq.json missing updated date');
if (faq.items.length < 15 || faq.items.length > 30) errors.push(`faq count ${faq.items.length} not in 15-30`);
for (const item of faq.items) {
  const words = item.a.trim().split(/\s+/).length;
  if (words < 40 || words > 60) errors.push(`${item.id}: answer words ${words} not in 40-60`);
  if (hype.test(item.a) || hype.test(item.q)) errors.push(`${item.id}: hype word`);
  const page = join(ROOT, 'documents/evalsutra/html', `faq-${item.id}.html`);
  if (!existsSync(page)) errors.push(`missing question page faq-${item.id}.html`);
  else {
    const html = readFileSync(page, 'utf8');
    if (!html.includes(`<h1>${item.q}</h1>`) && !html.includes(item.q)) errors.push(`question page missing H1 text ${item.id}`);
    if (!html.includes(item.a)) errors.push(`question page missing answer ${item.id}`);
    if (!html.includes('"@type":"FAQPage"') || !html.includes(item.a)) errors.push(`question page FAQPage JSON-LD mismatch ${item.id}`);
  }
}
const faqIndex = readFileSync(join(ROOT, 'documents/evalsutra/html/11-faq-and-glossary.html'), 'utf8');
if (!faqIndex.includes('"@type":"FAQPage"')) errors.push('FAQ index missing FAQPage JSON-LD');
for (const item of faq.items) {
  if (!faqIndex.includes(item.a)) errors.push(`FAQ index missing answer ${item.id}`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`aeo ok: ${faq.items.length} answers`);
