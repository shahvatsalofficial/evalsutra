#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Builds the offline kit (tarball, file manifest, SBOM, SHA256SUMS). No registry. Usage: [--out dir]
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { MANIFEST } from '../packages/core/install-manifest.mjs';
import { runNpm } from './npm-cli.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const KIT_FILE = /^(evalsutra-.*\.(tgz|manifest\.sha256|cdx\.json)|SHA256SUMS(\.sigstore\.json)?)$/;

// Minimal ustar reader for the short paths npm writes.
export function readTarEntry(tgz, wanted) {
  const tar = gunzipSync(tgz);
  for (let at = 0; at + 512 <= tar.length;) {
    const name = tar.toString('utf8', at, at + 100).replace(/\0.*$/s, '');
    const size = parseInt(tar.toString('utf8', at + 124, at + 136), 8) || 0;
    if (name === wanted) return tar.subarray(at + 512, at + 512 + size);
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return null;
}

function runScript(name, arg) {
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts', name), arg], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${name} failed: ${r.stderr}`);
}

export function buildKit({ out }) {
  mkdirSync(out, { recursive: true });
  for (const name of readdirSync(out)) if (KIT_FILE.test(name)) rmSync(join(out, name));
  runNpm(['pack', '--pack-destination', out], ROOT);
  const tgz = readdirSync(out).find(n => n.endsWith('.tgz'));
  const manifest = tgz && readTarEntry(readFileSync(join(out, tgz)), `package/${MANIFEST}`);
  if (!manifest) throw new Error(`the packed tarball has no ${MANIFEST}`);
  writeFileSync(join(out, tgz.replace(/\.tgz$/, '.manifest.sha256')), manifest);
  runScript('sbom.mjs', out);
  runScript('checksums.mjs', out);
  return tgz;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const at = process.argv.indexOf('--out');
    if (at > 0 && !process.argv[at + 1]) throw new Error('--out needs a folder');
    const out = resolve(at > 0 ? process.argv[at + 1] : join(ROOT, 'artifacts', 'offline-kit'));
    console.log(`offline kit: ${buildKit({ out })} in ${out}`);
  } catch (error) {
    console.error(`offline-kit: ${error.message}`);
    process.exit(1);
  }
}
