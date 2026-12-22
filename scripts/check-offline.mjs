#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanOffline, egressStatement } from '../packages/core/offline.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const hits = scanOffline(ROOT);
if (hits.length) {
  console.error(hits.join('\n'));
  process.exit(1);
}
console.log(egressStatement());
