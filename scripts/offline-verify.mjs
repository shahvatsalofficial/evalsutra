#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Installs from an offline kit into a temp folder, runs verify-install, then proves a tampered file is rejected.
// Usage: offline-verify.mjs <kit-dir> [--require-no-network]
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseManifest } from '../packages/core/install-manifest.mjs';
import { runNpm } from './npm-cli.mjs';

export function hasExternalNetwork(interfaces) {
  return Object.values(interfaces).some(list => list.some(a => !a.internal));
}

export function checkKitSums(kit) {
  const sums = join(kit, 'SHA256SUMS');
  if (!existsSync(sums)) return { problems: ['missing: SHA256SUMS'], names: [] };
  const expected = parseManifest(readFileSync(sums, 'utf8'));
  const problems = [];
  for (const [name, hex] of expected) {
    if (!existsSync(join(kit, name))) problems.push(`missing: ${name}`);
    else if (createHash('sha256').update(readFileSync(join(kit, name))).digest('hex') !== hex) problems.push(`changed: ${name}`);
  }
  // The signature bundle is made over SHA256SUMS, so it cannot be listed inside it.
  for (const name of readdirSync(kit)) if (!expected.has(name) && !/^SHA256SUMS(\.sigstore\.json)?$/.test(name)) problems.push(`unlisted: ${name}`);
  return { problems, names: [...expected.keys()] };
}

export function verifyKit({ kit, requireNoNetwork = false, interfaces = networkInterfaces() }) {
  if (requireNoNetwork && hasExternalNetwork(interfaces)) throw new Error('network is reachable; run inside a network-disabled sandbox');
  const steps = [];
  const sums = checkKitSums(kit);
  if (sums.problems.length) throw new Error(`kit check failed: ${sums.problems.join(', ')}`);
  const tgz = sums.names.find(n => n.endsWith('.tgz'));
  const trusted = sums.names.find(n => n.endsWith('.manifest.sha256'));
  if (!tgz || !trusted) throw new Error('kit needs a .tgz and a .manifest.sha256 listed in SHA256SUMS');
  steps.push('sums');
  const work = mkdtempSync(join(tmpdir(), 'es-offline-'));
  try {
    // An empty cache plus --offline: npm can use nothing but the tarball.
    runNpm(['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--prefix', work, '--cache', join(work, 'cache'), join(kit, tgz)], work);
    steps.push('install');
    const installed = join(work, 'node_modules', 'evalsutra');
    const run = (expect, label, ...args) => {
      const r = spawnSync(process.execPath, [join(installed, 'packages/cli/evalsutra.mjs'), ...args], { cwd: work, encoding: 'utf8' });
      if (r.status !== expect) throw new Error(`${label}: exit ${r.status}, wanted ${expect}\n${r.stdout}${r.stderr}`);
      steps.push(label);
      return r.stdout;
    };
    run(0, 'verify-install', 'verify-install', '--json');
    run(0, 'verify-install --manifest', 'verify-install', '--json', '--manifest', join(kit, trusted));
    run(0, 'demo', 'demo', '--out', join(work, 'demo'));
    appendFileSync(join(installed, 'packages/core/sign.mjs'), '// tampered\n');
    const out = run(1, 'tampered file rejected', 'verify-install', '--json');
    if (!out.includes('changed: packages/core/sign.mjs')) throw new Error(`tampered file not named:\n${out}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  return { steps };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const kit = process.argv[2];
    if (!kit || kit.startsWith('--')) throw new Error('usage: offline-verify.mjs <kit-dir> [--require-no-network]');
    const requireNoNetwork = process.argv.includes('--require-no-network');
    const { steps } = verifyKit({ kit: resolve(kit), requireNoNetwork });
    console.log(`offline verify ok${requireNoNetwork ? ' (no external network interface)' : ''}: ${steps.join(', ')}`);
  } catch (error) {
    console.error(`offline-verify: ${error.message}`);
    process.exit(1);
  }
}
