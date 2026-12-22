// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { createHmac } from 'node:crypto';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { ROOT } from '../cli/install.mjs';

const SKIP = new Set(['node_modules', '.git', 'artifacts', 'steering']);
const SEV = { critical: 3, high: 2, medium: 1, low: 0 };
const GENERIC = /(?:api[_-]?key|secret|token|password|passwd)\s*[:=]\s*['"]([A-Za-z0-9_\-+/=]{20,})['"]/gi;

export function loadSecretRules(root = ROOT) {
  return JSON.parse(readFileSync(join(root, 'rules', 'secrets.json'), 'utf8')).rules;
}

export function fingerprint(value, salt = 'evalsutra') {
  return createHmac('sha256', salt).update(String(value)).digest('hex').slice(0, 16);
}

function allowed(line) {
  return /evalsutra:allow\s+reason=\S+/.test(line);
}

function boundaryOk(line, at) {
  if (at <= 0) return true;
  return !/[A-Za-z0-9]/.test(line[at - 1]);
}

function takeToken(line, at, rule) {
  if (!boundaryOk(line, at)) return null;
  const rest = line.slice(at);
  const m = rule.id === 'twilio'
    ? /^SK[0-9a-fA-F]{32}\b/.exec(rest)
    : /^[A-Za-z0-9_+\/=.-]+/.exec(rest);
  if (!m) return null;
  const slice = m[0];
  if (!slice.startsWith(rule.prefix) || slice.length < rule.minLength) return null;
  return slice;
}

function shannon(text) {
  const freq = Object.create(null);
  for (const ch of text) freq[ch] = (freq[ch] ?? 0) + 1;
  let h = 0;
  for (const n of Object.values(freq)) {
    const p = n / text.length;
    h -= p * Math.log2(p);
  }
  return h;
}

function checksumOk(rule, slice) {
  if (!rule.checksum) return true;
  if (rule.checksum === 'github-length') return slice.length >= rule.minLength;
  return true;
}

export function scanText(text, { rules = loadSecretRules(), file = 'input', salt = 'evalsutra', baseline = [], prefixRe: compiled } = {}) {
  const findings = [];
  const body = String(text);
  const re = compiled ?? prefixRe(rules);
  const maybeGeneric = /api[_-]?key|secret|token|password|passwd/i.test(body);
  if (!re.test(body) && !maybeGeneric) return findings;
  const lines = body.split(/\r?\n/);
  const base = new Set(baseline.map(b => `${b.rule}:${b.fingerprint}`));
  if (re.test(body)) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (allowed(line)) continue;
      for (const rule of rules) {
        if (!line.includes(rule.prefix)) continue;
        let from = 0;
        while (from < line.length) {
          const at = line.indexOf(rule.prefix, from);
          if (at < 0) break;
          const slice = takeToken(line, at, rule);
          if (slice && checksumOk(rule, slice)) {
            const fp = fingerprint(slice, salt);
            if (!base.has(`${rule.id}:${fp}`)) {
              findings.push({ rule: rule.id, provider: rule.provider, file, line: i + 1, severity: rule.severity, fingerprint: fp, checksum: rule.checksum ?? null });
            }
          }
          from = at + rule.prefix.length;
        }
      }
    }
  }
  if (!maybeGeneric) return findings;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (allowed(line)) continue;
    GENERIC.lastIndex = 0;
    let m;
    while ((m = GENERIC.exec(line))) {
      const value = m[1];
      if (shannon(value) < 3.5) continue;
      const fp = fingerprint(value, salt);
      if (!base.has(`generic-entropy:${fp}`)) {
        findings.push({ rule: 'generic-entropy', provider: 'generic', file, line: i + 1, severity: 'high', fingerprint: fp, checksum: null });
      }
    }
  }
  return findings;
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(ent.name)) continue;
    const p = join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (ent.isFile()) out.push(p);
  }
  return out;
}

function prefixRe(rules) {
  return new RegExp(rules.map(r => r.prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'));
}

let RULE_CACHE;
export function loadSecretRulesCached(root = ROOT) {
  if (!RULE_CACHE) RULE_CACHE = loadSecretRules(root);
  return RULE_CACHE;
}

export function loadBaseline(path, now = Date.now()) {
  if (!path || !existsSync(path)) return [];
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const rows = Array.isArray(data) ? data : (data.entries ?? data.findings ?? []);
  return rows.filter(r => !r.expiresAt || Date.parse(r.expiresAt) > now);
}

function scanFiles(files, target, isDir, opts) {
  const rules = opts.rules ?? loadSecretRulesCached();
  const compiled = prefixRe(rules);
  const findings = [];
  for (const file of files) {
    let text;
    try { text = readFileSync(file, 'utf8'); } catch { continue; }
    findings.push(...scanText(text, { ...opts, rules, prefixRe: compiled, file: isDir ? relative(target, file) : file }));
  }
  return findings;
}

export function scanPath(target, opts = {}) {
  const st = statSync(target);
  const files = st.isDirectory() ? walk(target) : [target];
  return scanFiles(files, target, st.isDirectory(), opts);
}

export async function scanPathAsync(target, opts = {}) {
  const st = statSync(target);
  const files = st.isDirectory() ? walk(target) : [target];
  const rules = opts.rules ?? loadSecretRulesCached();
  const compiled = prefixRe(rules);
  const findings = [];
  const width = 256;
  for (let i = 0; i < files.length; i += width) {
    const chunk = files.slice(i, i + width);
    const texts = await Promise.all(chunk.map(async file => {
      try { return [file, await readFile(file, 'utf8')]; } catch { return [file, null]; }
    }));
    for (const [file, text] of texts) {
      if (text == null) continue;
      findings.push(...scanText(text, { ...opts, rules, prefixRe: compiled, file: st.isDirectory() ? relative(target, file) : file }));
    }
  }
  return findings;
}

export function meetsFailOn(findings, failOn) {
  if (!failOn) return findings.length > 0;
  const floor = SEV[failOn] ?? 0;
  return findings.some(f => (SEV[f.severity] ?? 0) >= floor);
}

export function toSarif(findings, tool = 'evalsutra') {
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: { driver: { name: tool, rules: [...new Set(findings.map(f => f.rule))].map(id => ({ id })) } },
      results: findings.map(f => ({
        ruleId: f.rule,
        level: f.severity === 'critical' ? 'error' : 'warning',
        message: { text: `${f.provider} fingerprint ${f.fingerprint}` },
        locations: [{ physicalLocation: { artifactLocation: { uri: f.file }, region: { startLine: f.line } } }]
      }))
    }]
  };
}

export function toGitleaksBaseline(findings) {
  return findings.map(f => ({ RuleID: f.rule, File: f.file, StartLine: f.line, Fingerprint: f.fingerprint }));
}

export function toTrufflehogBaseline(findings) {
  return findings.map(f => ({ DetectorName: f.provider, file: f.file, line: f.line, fingerprint: f.fingerprint }));
}

export function precisionRecall(samples, opts = {}) {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const sample of samples) {
    const hit = scanText(sample.text, opts).length > 0;
    if (sample.expectHit && hit) tp++;
    else if (sample.expectHit && !hit) fn++;
    else if (!sample.expectHit && hit) fp++;
    else tn++;
  }
  return {
    tp, fp, fn, tn,
    precision: tp + fp ? tp / (tp + fp) : 1,
    recall: tp + fn ? tp / (tp + fn) : 1
  };
}

export function textReport(findings) {
  if (!findings.length) return 'scan: 0 findings\n';
  return findings.map(f => `${f.severity}\t${f.rule}\t${f.file}:${f.line}\t${f.fingerprint}`).join('\n') + '\n';
}
