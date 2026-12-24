// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Runs the npm that ships with this Node, without a shell, on Windows and Linux.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

export function npmCli(nodePath = process.execPath) {
  const found = [
    join(dirname(nodePath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    join(dirname(nodePath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js')
  ].find(p => existsSync(p));
  if (!found) throw new Error('npm-cli.js not found next to this Node install');
  return found;
}

// Lifecycle scripts inherit npm_config_* from the outer npm; drop them so the inner call is not steered by it.
export function runNpm(args, cwd) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^npm_config_(json|dry_run|pack_destination)$/i.test(k)));
  const r = spawnSync(process.execPath, [npmCli(), ...args], { cwd, env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`npm ${args[0]} failed: ${(r.stderr || r.stdout || '').trim()}`);
  return r.stdout;
}
