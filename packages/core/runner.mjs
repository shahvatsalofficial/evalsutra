// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Opt-in command runner. Never runs in the caller repo. Replay stays the default.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sandboxVerdict, liveSandboxFacts } from './sandbox.mjs';

export function runCommand({ command, args = [], consent = false, timeoutMs = 10000, maxOutput = 100000, facts } = {}) {
  if (!consent) throw new Error('live runner needs --consent');
  if (!command || typeof command !== 'string') throw new Error('command runner needs a command');
  const verdict = sandboxVerdict(facts ?? liveSandboxFacts());
  if (verdict.verdict === 'DO NOT RUN') {
    const err = new Error(`sandbox gate: ${verdict.verdict}`);
    err.exitCode = 2;
    throw err;
  }
  const dir = mkdtempSync(join(tmpdir(), 'evalsutra-run-'));
  try {
    const started = Date.now();
    const r = spawnSync(command, args, { cwd: dir, encoding: 'utf8', timeout: timeoutMs, env: { PATH: process.env.PATH, EVALSUTRA_SANDBOX: '1' } });
    const stdout = String(r.stdout ?? '').slice(0, maxOutput);
    const stderr = String(r.stderr ?? '').slice(0, maxOutput);
    writeFileSync(join(dir, 'stdout.txt'), stdout);
    return {
      sourceType: 'actual_run',
      output: stdout,
      toolCalls: [],
      latencyMs: Date.now() - started,
      exitCode: r.status ?? 1,
      stderr,
      sandbox: verdict.verdict,
      command,
      cwd: 'temp',
      envNames: ['PATH', 'EVALSUTRA_SANDBOX']
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
