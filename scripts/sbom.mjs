#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// CycloneDX 1.5 SBOM for a zero-dependency package. No network.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const outDir = resolve(process.argv[2] ?? join(ROOT, 'artifacts'));
mkdirSync(outDir, { recursive: true });
const serial = createHash('sha256').update(`${pkg.name}@${pkg.version}`).digest('hex').slice(0, 32);
const bom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  serialNumber: `urn:uuid:${serial.slice(0, 8)}-${serial.slice(8, 12)}-${serial.slice(12, 16)}-${serial.slice(16, 20)}-${serial.slice(20, 32)}`,
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    component: {
      type: 'application',
      name: pkg.name,
      version: pkg.version,
      licenses: [{ license: { id: pkg.license } }],
      purl: `pkg:npm/${pkg.name}@${pkg.version}`
    }
  },
  components: []
};
const dest = join(outDir, `evalsutra-${pkg.version}.cdx.json`);
writeFileSync(dest, JSON.stringify(bom, null, 2) + '\n');
console.log(dest);
