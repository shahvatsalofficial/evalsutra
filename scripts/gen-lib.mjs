// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Shared helpers for generated docs: read, write or check outputs, and replace marked blocks.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function rootFromEnv() {
  return resolve(process.env.EVALSUTRA_ROOT || REPO_ROOT);
}

export function readText(root, rel) {
  return readFileSync(join(root, rel), 'utf8').replace(/\r\n/g, '\n');
}

export function readJsonFile(root, rel) {
  return JSON.parse(readText(root, rel));
}

export function jsonText(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function isMain(metaUrl) {
  return Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(metaUrl);
}

export function replaceBlock(text, name, body, { before } = {}) {
  const start = `<!-- generated:${name} -->`;
  const end = `<!-- /generated:${name} -->`;
  const block = `${start}\n${body.trim()}\n${end}`;
  const a = text.indexOf(start);
  const b = text.indexOf(end);
  if (a >= 0 && b > a) return text.slice(0, a) + block + text.slice(b + end.length);
  if (before && text.includes(before)) {
    const at = text.indexOf(before);
    return `${text.slice(0, at)}${block}\n\n${text.slice(at)}`;
  }
  return `${text.trimEnd()}\n\n${block}\n`;
}

export function blockOf(text, name) {
  const start = `<!-- generated:${name} -->`;
  const end = `<!-- /generated:${name} -->`;
  const a = text.indexOf(start);
  const b = text.indexOf(end);
  return a >= 0 && b > a ? text.slice(a + start.length, b).trim() : null;
}

export function staleOutputs(root, outputs) {
  const stale = [];
  for (const [rel, content] of Object.entries(outputs)) {
    const path = join(root, rel);
    if (!existsSync(path)) { stale.push(rel); continue; }
    if (Buffer.isBuffer(content)) {
      if (!readFileSync(path).equals(content)) stale.push(rel);
    } else if (readText(root, rel) !== content) stale.push(rel);
  }
  return stale;
}

export function writeOutputs(root, outputs) {
  for (const [rel, content] of Object.entries(outputs)) {
    const path = join(root, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
}

export function runGenerator(name, outputs, root = REPO_ROOT) {
  if (process.argv.includes('--check')) {
    const stale = staleOutputs(root, outputs);
    if (stale.length) {
      console.error(`${name}: stale ${stale.join(', ')}`);
      process.exit(1);
    }
    console.log(`${name}: checked ${Object.keys(outputs).length} files`);
    return;
  }
  writeOutputs(root, outputs);
  console.log(`${name}: wrote ${Object.keys(outputs).length} files`);
}

export function finishCheck(name, errors, ok) {
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(`${name} ok${ok ? `: ${ok}` : ''}`);
}

export function xml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
