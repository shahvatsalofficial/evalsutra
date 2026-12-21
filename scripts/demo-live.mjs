#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Opt-in toy agent demo. Needs --consent. Runs in a temp folder. Nothing leaves the machine.
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCommand } from '../packages/core/runner.mjs';
import { evaluateSuite } from '../packages/core/evaluate.mjs';

if (!process.argv.includes('--consent')) {
  console.error('demo-live needs --consent');
  process.exit(1);
}
const obs = runCommand({
  command: process.execPath,
  args: ['-e', 'console.log("toy-ok")'],
  consent: true,
  facts: { platform: 'linux', container: true, credentialStores: [], egress: false, metadata: false, githubRunner: false }
});
const suite = {
  schemaVersion: 1,
  name: 'toy-live',
  cases: [{ id: 'toy', assertions: [{ type: 'equals', value: 'toy-ok' }] }]
};
const report = evaluateSuite(suite, { cases: { toy: { sourceType: 'actual_run', output: obs.output.trim() } } });
const dir = mkdtempSync(join(tmpdir(), 'evalsutra-demo-live-'));
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ gate: report.releaseGate, cwd: obs.cwd, out: dir, sandbox: obs.sandbox }, null, 2));
if (report.releaseGate !== 'GO_CANDIDATE') process.exit(2);
