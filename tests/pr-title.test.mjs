// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';

const script = join(resolve(import.meta.dirname, '..'), 'scripts/check-pr-title.mjs');
const lint = title => spawnSync(process.execPath, [script, title], { encoding: 'utf8', env: { ...process.env, PR_TITLE: title } }).status;

test('long Dependabot titles pass', () => assert.equal(lint('deps: Bump actions/upload-pages-artifact from 5.0.0 to 5.0.1 in the actions group across 1 directory'), 0));
test('long hand-written titles still fail', () => assert.equal(lint('feat: ' + 'x'.repeat(100)), 1));
test('endless Dependabot titles still fail', () => assert.equal(lint('deps: ' + 'x'.repeat(220)), 1));
