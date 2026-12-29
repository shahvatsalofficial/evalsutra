#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-79: summarise a Lighthouse phone report. Always exits 0; this is a report, not a gate.
import { existsSync, readFileSync } from 'node:fs';
import { isMain } from './gen-lib.mjs';

export const TARGETS = { seo: 100, performance: 90, accessibility: 95, 'best-practices': 95 };

export function summarise(report) {
  const cats = report?.categories;
  if (!cats || typeof cats !== 'object') return ['lighthouse: NOT_RUN (no report)'];
  return Object.entries(TARGETS).map(([id, target]) => {
    const score = cats[id]?.score;
    if (typeof score !== 'number') return `lighthouse ${id}: NOT_RUN`;
    const pct = Math.round(score * 100);
    return `lighthouse ${id}: ${pct} (target ${target}) ${pct >= target ? 'ok' : 'below target'}`;
  });
}

if (isMain(import.meta.url)) {
  const file = process.argv[2];
  let report = null;
  if (file && existsSync(file)) {
    try { report = JSON.parse(readFileSync(file, 'utf8')); } catch { report = null; }
  }
  console.log(summarise(report).join('\n'));
}
