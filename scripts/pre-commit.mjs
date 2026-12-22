#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Local pre-commit secret scan. Never prints secret values.
// Test and fixture trees hold synthetic canaries on purpose; they are scanned by unit tests, not this gate.
import { scanPath, textReport, meetsFailOn } from '../packages/core/secretscan.mjs';
import { resolve } from 'node:path';

const target = resolve(process.argv[2] ?? '.');
const skip = /^(tests|fixtures|examples)[\\/]/;
const findings = scanPath(target).filter(f => !skip.test(String(f.file)));
process.stdout.write(textReport(findings));
if (meetsFailOn(findings, 'critical')) process.exit(2);
