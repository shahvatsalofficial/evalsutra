#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-144: render every Mermaid diagram with the locked mermaid-cli. Fails if any diagram does not render.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { REPO_ROOT, isMain } from './gen-lib.mjs';

export const DIRS = ['docs/architecture', 'flows'];

export function diagramFiles(root) {
  return DIRS.flatMap(d => (existsSync(join(root, d)) ? readdirSync(join(root, d)).filter(n => n.endsWith('.mmd')).sort().map(n => `${d}/${n}`) : []));
}

export function findBrowser(env = process.env) {
  const list = [env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'];
  return list.find(p => p && existsSync(p)) || null;
}

export function renderOne(cli, input, output, config) {
  const r = spawnSync(process.execPath, [cli, '-q', '-p', config, '-i', input, '-o', output], { encoding: 'utf8', timeout: 60000 });
  if (r.status !== 0 || !existsSync(output)) return (r.stderr || r.stdout || 'no output').trim().split('\n')[0];
  const svg = readFileSync(output, 'utf8');
  if (!svg.includes('<svg') || /Syntax error in text/.test(svg)) return 'rendered an error diagram';
  return null;
}

if (isMain(import.meta.url)) {
  const cli = join(REPO_ROOT, '.github/mermaid-tools/node_modules/@mermaid-js/mermaid-cli/src/cli.js');
  const browser = findBrowser();
  if (!existsSync(cli) || !browser) {
    console.error('NOT_RUN: mermaid-cli or Chrome is missing. Run npm ci --prefix .github/mermaid-tools --ignore-scripts');
    process.exit(1);
  }
  const files = diagramFiles(REPO_ROOT);
  if (!files.length) { console.error('NOT_RUN: no diagrams found'); process.exit(1); }
  const tmp = mkdtempSync(join(tmpdir(), 'es-mmd-'));
  const errors = [];
  try {
    const config = join(tmp, 'puppeteer.json');
    writeFileSync(config, JSON.stringify({ executablePath: browser, args: ['--no-sandbox'] }));
    for (const [i, f] of files.entries()) {
      const err = renderOne(cli, join(REPO_ROOT, f), join(tmp, `${i}.svg`), config);
      if (err) errors.push(`${f}: ${err}`);
    }
    const bad = join(tmp, 'bad.mmd');
    writeFileSync(bad, 'flowchart TB\n  a[ --> (((\n');
    if (!renderOne(cli, bad, join(tmp, 'bad.svg'), config)) errors.push('self-test: a broken diagram was accepted');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log(`diagrams ok: ${files.length} rendered with mermaid-cli`);
}
