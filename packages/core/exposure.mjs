// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../cli/install.mjs';

export function loadExposure(root = ROOT) {
  return JSON.parse(readFileSync(join(root, 'rules', 'exposure.json'), 'utf8'));
}

export function coverageTable(root = ROOT) {
  return loadExposure(root).stacks.map(s => {
    const fixture = join(root, 'fixtures', 'exposure', `${s.stack}.txt`);
    const hits = existsSync(fixture)
      ? scanExposure(readFileSync(fixture, 'utf8'), root).filter(f => f.stack === s.stack)
      : [];
    return { stack: s.stack, rules: s.rules.length, tested: s.rules.length >= 3 && hits.length >= 3 };
  });
}

export function scanExposure(text, root = ROOT) {
  const findings = [];
  for (const stack of loadExposure(root).stacks) {
    for (const rule of stack.rules) {
      if (String(text).includes(rule.pattern)) findings.push({ stack: stack.stack, id: rule.id, risk: rule.risk, fix: rule.fix });
    }
  }
  return findings;
}
