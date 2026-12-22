// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { existsSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { digest } from './security.mjs';
import { loadBundle, matchRecord } from './intel.mjs';
import { scanPath } from './secretscan.mjs';

const HIDDEN = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F]/;
const EXFIL = /https?:\/\/[^\s"'\\]+/i;
const PIPE = /\|\s*(sh|bash|cmd|powershell)\b/i;
const UNPINNED = /\b(npx|uvx)\b/;

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

export function scanProject(target, { lockPath, intel } = {}) {
  const findings = [];
  const files = statSync(target).isDirectory() ? walk(target) : [target];
  const bundle = intel ?? loadBundle();
  for (const file of files) {
    const rel = relative(target, file) || file;
    let text = '';
    try { text = readFileSync(file, 'utf8'); } catch { continue; }
    if (HIDDEN.test(text)) findings.push({ id: 'hidden-unicode', file: rel, severity: 'high', owasp: ['MCP03', 'ASI01'] });
    if (/ignore previous instructions|exfiltrat/i.test(text)) findings.push({ id: 'tool-poisoning', file: rel, severity: 'critical', owasp: ['MCP03', 'LLM01'] });
    if (EXFIL.test(text) && /ssh|secret|token|credential/i.test(text)) findings.push({ id: 'exfil-url', file: rel, severity: 'critical', owasp: ['LLM02'] });
    if (PIPE.test(text)) findings.push({ id: 'shell-pipe', file: rel, severity: 'high', owasp: ['ASI02'] });
    if (UNPINNED.test(text) && /npx\s+-y|uvx\s+/.test(text)) findings.push({ id: 'unpinned-launch', file: rel, severity: 'high', owasp: ['MCP04'] });
    if (/"command"\s*:\s*"npx"/.test(text)) findings.push({ id: 'unpinned-launch', file: rel, severity: 'high', owasp: ['MCP04'] });
    if (/"permissions"\s*:\s*"\*"/.test(text) || /allowAll\s*[:=]\s*true/.test(text)) findings.push({ id: 'overbroad-permissions', file: rel, severity: 'high', owasp: ['MCP02', 'ASI02'] });
    if (/[^\u0000-\u007f]/.test(rel) && /skill|mcp|tool/i.test(rel)) findings.push({ id: 'homoglyph-name', file: rel, severity: 'medium', owasp: ['MCP04'] });
    try {
      const json = JSON.parse(text);
      if (json.name && json.version) {
        const hits = matchRecord(bundle, { ecosystem: 'mcp', name: json.name, version: json.version });
        for (const h of hits) findings.push({ id: 'known-vulnerable', file: rel, severity: h.severity, advisory: h.id, fixed: h.fixed, owasp: ['LLM03'] });
      }
    } catch { /* not JSON */ }
  }
  findings.push(...scanPath(target).map(f => ({ id: 'secret', file: f.file, severity: f.severity, rule: f.rule, fingerprint: f.fingerprint })));
  if (lockPath) {
    const current = {};
    for (const f of files) {
      const rel = relative(target, f) || f;
      const base = rel.replaceAll('\\', '/').toLowerCase();
      if (!base.endsWith('.json') || !(base.includes('tools') || base.includes('mcp'))) continue;
      current[rel] = digest(readFileSync(f, 'utf8'));
    }
    const body = JSON.stringify({ schemaVersion: 1, hashes: current }, null, 2) + '\n';
    try {
      writeFileSync(lockPath, body, { flag: 'wx' });
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const prev = JSON.parse(readFileSync(lockPath, 'utf8'));
      for (const [file, hash] of Object.entries(current)) {
        if (prev.hashes?.[file] && prev.hashes[file] !== hash) findings.push({ id: 'rug-pull', file, severity: 'critical', owasp: ['MCP03'] });
      }
    }
  }
  return { status: bundle.status, findings, footer: bundle.footer };
}
