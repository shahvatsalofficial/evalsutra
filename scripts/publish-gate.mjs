#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fail closed: publish only when CI gate is green for this commit and the version is new.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publishDecision } from './safety-net.mjs';
import { runNpm } from './npm-cli.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const sha = process.env.GITHUB_SHA || process.env.PUBLISH_SHA || '';
const repo = process.env.GITHUB_REPOSITORY || 'shahvatsalofficial/evalsutra';

function gateFromEnv() {
  if (process.env.CI_GATE_RESULT) return process.env.CI_GATE_RESULT;
  if (!sha) return undefined;
  if (!/^[0-9a-f]{40}$/.test(sha)) return undefined;
  const r = spawnSync('gh', ['api', `repos/${repo}/commits/${sha}/check-runs?check_name=CI%20gate&filter=latest`, '--jq', '.check_runs'], { encoding: 'utf8' });
  if (r.status !== 0) return undefined;
  try {
    const runs = JSON.parse(r.stdout || '[]');
    const gate = (Array.isArray(runs) ? runs : []).find(x => x.name === 'CI gate');
    return gate?.conclusion;
  } catch {
    return undefined;
  }
}

function versionOnNpm() {
  if (process.env.VERSION_ON_NPM === 'true') return true;
  if (process.env.VERSION_ON_NPM === 'false') return false;
  try {
    return String(runNpm(['view', `${pkg.name}@${pkg.version}`, 'version'], ROOT) || '').trim() === pkg.version;
  } catch (e) {
    // Only a clear "not found" from the registry means the version is new.
    return !/E404|404 Not Found/i.test(String(e.message || e));
  }
}

const decision = publishDecision({ gate: gateFromEnv(), versionOnNpm: versionOnNpm() });
console.log(JSON.stringify({ sha, version: pkg.version, ...decision }));
process.exit(decision.publish ? 0 : 1);
