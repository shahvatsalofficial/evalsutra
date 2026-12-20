// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

function npmCli() {
  const candidates = [
    process.env.npm_execpath,
    join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    join(dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js')
  ].filter(Boolean);
  return candidates.find(p => existsSync(p));
}

test('npm pack dry-run lists every schema file', () => {
  const cli = npmCli();
  assert.ok(cli, 'npm-cli.js not found next to Node');
  const r = spawnSync(process.execPath, [cli, 'pack', '--dry-run', '--json'], {
    cwd: root,
    encoding: 'utf8'
  });
  assert.equal(r.status, 0, r.stderr);
  const packed = JSON.parse(r.stdout);
  const files = (packed[0]?.files ?? packed.files ?? []).map(f => f.path ?? f);
  for (const name of ['suite', 'observations', 'trace', 'report', 'capsule', 'policy']) {
    assert.ok(files.includes(`schemas/${name}.schema.json`), `pack missing schemas/${name}.schema.json`);
  }
});
