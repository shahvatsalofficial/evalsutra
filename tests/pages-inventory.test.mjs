// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildReference, cliCommands, skillRows } from '../scripts/build-reference.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const node = (...args) => spawnSync(process.execPath, args, { encoding: 'utf8', cwd: root });

test('OSC-10 generators stay in sync with CLI, skills, changelog, and pages.json', () => {
  const built = buildReference();
  for (const [rel, content] of Object.entries(built)) {
    assert.equal(readFileSync(join(root, rel), 'utf8').replace(/\r\n/g, '\n'), content, rel);
  }
  const check = node(join(root, 'scripts/build-reference.mjs'), '--check');
  assert.equal(check.status, 0, check.stderr);
  const pages = node(join(root, 'scripts/check-pages.mjs'));
  assert.equal(pages.status, 0, pages.stderr);
  assert.ok(cliCommands().some(c => c.name === 'run'));
  assert.equal(skillRows().length, 18);
});

test('OSC-10 planted missing page and missing changelog version exit 1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'es-pages-'));
  try {
    cpSync(root, dir, { recursive: true, filter: src => !src.includes(`${join(root, 'node_modules')}`) && !src.includes(`${join(root, '.git')}`) && !src.includes('graphify-out') });
    const inv = JSON.parse(readFileSync(join(dir, 'pages.json'), 'utf8'));
    inv.pages.push({ id: 'ghost', file: 'ghost.html', nav: true });
    writeFileSync(join(dir, 'pages.json'), JSON.stringify(inv, null, 2));
    const missing = spawnSync(process.execPath, [join(dir, 'scripts/check-pages.mjs')], { encoding: 'utf8', cwd: dir, env: { ...process.env, EVALSUTRA_ROOT: dir } });
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /missing page ghost\.html/);
    writeFileSync(join(dir, 'pages.json'), readFileSync(join(root, 'pages.json')));
    writeFileSync(join(dir, 'documents/evalsutra/24-changelog.md'), '# Changelog\n\nno version here\n');
    const noVer = spawnSync(process.execPath, [join(dir, 'scripts/check-pages.mjs')], { encoding: 'utf8', cwd: dir, env: { ...process.env, EVALSUTRA_ROOT: dir } });
    assert.equal(noVer.status, 1);
    assert.match(noVer.stderr, /changelog page missing version/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('OSC-10 planted missing pages.json exits 1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'es-ref-'));
  try {
    const bad = spawnSync(process.execPath, [join(root, 'scripts/check-pages.mjs')], { encoding: 'utf8', cwd: dir, env: { ...process.env, EVALSUTRA_ROOT: dir } });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /missing pages\.json/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
