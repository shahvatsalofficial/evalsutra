#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// prepack: write install-manifest.sha256 for exactly the files npm will pack. postpack: --clean.
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANIFEST, formatManifest } from '../packages/core/install-manifest.mjs';
import { runNpm } from './npm-cli.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function buildManifest(root) {
  const [packed] = JSON.parse(runNpm(['pack', '--dry-run', '--json', '--ignore-scripts'], root));
  const names = packed.files.map(f => f.path).filter(path => path !== MANIFEST);
  return formatManifest(names.map(path => [path, createHash('sha256').update(readFileSync(join(root, path))).digest('hex')]));
}

export function removeManifest(root) {
  rmSync(join(root, MANIFEST), { force: true });
}

export function writeManifest(root) {
  removeManifest(root);
  writeFileSync(join(root, MANIFEST), buildManifest(root));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const at = process.argv.indexOf('--root');
    const root = at > 0 ? resolve(process.argv[at + 1] ?? '') : ROOT;
    // Silent on success: npm pack --json callers parse stdout.
    if (process.argv.includes('--clean')) removeManifest(root);
    else writeManifest(root);
  } catch (error) {
    console.error(`pack-manifest: ${error.message}`);
    process.exit(1);
  }
}
