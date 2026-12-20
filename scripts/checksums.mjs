#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv[2] ?? '.');
const names = readdirSync(dir).filter(n => statSync(join(dir, n)).isFile() && n !== 'SHA256SUMS').sort();
const lines = names.map(n => `${createHash('sha256').update(readFileSync(join(dir, n))).digest('hex')}  ${n}`);
writeFileSync(join(dir, 'SHA256SUMS'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
