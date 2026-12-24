// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// The fuzz gate: the planted-bad run must exit 1, then the clean run must exit 0.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const properties = fileURLToPath(new URL('./properties.js', import.meta.url));
const planted = spawnSync(process.execPath, [properties, '--planted-bad'], { encoding: 'utf8' });
if (planted.status !== 1 || !planted.stderr.includes('FAIL reports never emit markup')) {
  console.error(`fuzz self-test: the planted defect was not caught (exit ${planted.status})\n${planted.stderr}`);
  process.exit(1);
}
console.log('fuzz self-test ok: planted defect rejected (exit 1)');
process.exitCode = spawnSync(process.execPath, [properties], { stdio: 'inherit' }).status ?? 1;
