#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// First-party JavaScript linter for EvalSutra. Looks for common mistakes:
// eval, Function constructor, debugger, loose equality, and var.
// Default run is offline and blocking. --planted-bad writes a temp file that must fail.
import { readdirSync, readFileSync, statSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve, dirname, relative, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOTS = ['packages', 'scripts', 'tests', 'fuzz', 'documents/site'];
const SKIP_DIR = new Set(['node_modules', 'html', 'evidence', '.git']);
const EXT = new Set(['.mjs', '.js']);

const RULES = [
  { id: 'no-eval', re: /\beval\s*\(/, message: 'eval is forbidden' },
  { id: 'no-function-constructor', re: /\bnew\s+Function\s*\(/, message: 'Function constructor is forbidden' },
  { id: 'no-debugger', re: /\bdebugger\b/, message: 'debugger statement is forbidden' },
  { id: 'no-var', re: /(^|[^.\w])var\s+[A-Za-z_$]/, message: 'var is forbidden; use const or let' },
  { id: 'eqeq', re: /(^|[^=!<>])==(?!\s*null\b)([^=]|$)/, message: 'loose equality == is forbidden; use ===' },
  { id: 'neq', re: /(^|[^!])!=(?!\s*null\b)([^=]|$)/, message: 'loose inequality != is forbidden; use !==' }
];

function walk(dir, files = []) {
  let entries;
  try { entries = readdirSync(dir); } catch { return files; }
  for (const name of entries) {
    if (SKIP_DIR.has(name)) continue;
    const full = join(dir, name);
    let st;
    try { st = statSync(full); } catch { continue; }
    if (st.isDirectory()) walk(full, files);
    else if (EXT.has(extname(name))) files.push(full);
  }
  return files;
}

function stripNoise(line) {
  return line
    .replace(/\\['"`]/g, '')
    .replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '""')
    .replace(/\/(?:\\.|[^/\n])+\/[gimsuy]*/g, '/re/')
    .replace(/\/\/.*$/, '');
}

export function lintText(text, file = 'input.mjs') {
  const findings = [];
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = stripNoise(raw);
    if (!line.trim() || line.trim().startsWith('*') || line.trim().startsWith('/*')) continue;
    for (const rule of RULES) {
      if (rule.re.test(line)) findings.push({ file, line: i + 1, id: rule.id, message: rule.message, text: raw.trim().slice(0, 160) });
    }
  }
  return findings;
}

export function lintTree(root = ROOT) {
  const findings = [];
  for (const rel of ROOTS) {
    const dir = join(root, rel);
    for (const file of walk(dir)) {
      const text = readFileSync(file, 'utf8');
      findings.push(...lintText(text, relative(root, file).replace(/\\/g, '/')));
    }
  }
  return findings;
}

export function main(argv = process.argv.slice(2), { log = console.log, error = console.error, root = ROOT } = {}) {
  if (argv.includes('--planted-bad')) {
    const dir = mkdtempSync(join(tmpdir(), 'es-lint-'));
    try {
      const bad = join(dir, 'bad.mjs');
      writeFileSync(bad, 'var x = 1;\nif (x == 2) eval("x");\n');
      const findings = lintText(readFileSync(bad, 'utf8'), 'bad.mjs');
      if (findings.length < 3) {
        error('planted-bad lint sample was not caught');
        return 1;
      }
      log(`lint planted-bad caught ${findings.length} finding(s)`);
      return 1;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  const findings = lintTree(root);
  if (findings.length) {
    for (const f of findings) error(`${f.file}:${f.line}: ${f.id}: ${f.message} :: ${f.text}`);
    error(`lint failed: ${findings.length} finding(s)`);
    return 1;
  }
  log('lint ok');
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
