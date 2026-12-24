#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Two clean builds must give byte-identical tarballs. Default: two fresh copies of the checkout with
// different file times. --a dir --b dir compares two given source folders.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runNpm } from './npm-cli.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function cleanCopy(from, to, files, mtime) {
  for (const file of files) {
    mkdirSync(dirname(join(to, file)), { recursive: true });
    copyFileSync(join(from, file), join(to, file));
    utimesSync(join(to, file), mtime, mtime);
  }
}

export function packDir(dir, out) {
  runNpm(['pack', '--pack-destination', out], dir);
  return join(out, readdirSync(out).find(n => n.endsWith('.tgz')));
}

export function compareTarballs(a, b) {
  const [x, y] = [a, b].map(path => readFileSync(path));
  const hex = buf => createHash('sha256').update(buf).digest('hex');
  return { ok: x.equals(y), a: hex(x), b: hex(y) };
}

function checkoutFiles() {
  const r = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ls-files failed: ${r.stderr}`);
  return r.stdout.split('\0').filter(Boolean);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const work = mkdtempSync(join(tmpdir(), 'es-repro-'));
  let code = 1;
  try {
    const value = name => { const at = process.argv.indexOf(name); return at > 0 ? process.argv[at + 1] : undefined; };
    let a = value('--a');
    let b = value('--b');
    if (Boolean(a) !== Boolean(b)) throw new Error('--a and --b go together');
    if (!a) {
      const files = checkoutFiles();
      [a, b] = [join(work, 'a'), join(work, 'b')];
      cleanCopy(ROOT, a, files, 1_000_000_000);
      cleanCopy(ROOT, b, files, 1_700_000_000);
    }
    const [outA, outB] = ['out-a', 'out-b'].map(name => { mkdirSync(join(work, name)); return join(work, name); });
    const result = compareTarballs(packDir(resolve(a), outA), packDir(resolve(b), outB));
    if (!result.ok) console.error(`reproducible pack mismatch ${result.a} != ${result.b}`);
    else { console.log(`reproducible pack ok: ${result.a}`); code = 0; }
  } catch (error) {
    console.error(`reproducible-pack: ${error.message}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  process.exit(code);
}
