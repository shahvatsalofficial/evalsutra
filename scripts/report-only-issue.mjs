#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Opens or updates the single report-only issue. Never fails a pull request.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const settingsPath = process.env.SETTINGS_FILE;
const discoverPath = process.env.DISCOVER_FILE;
if (!settingsPath || !discoverPath) {
  console.error('SETTINGS_FILE and DISCOVER_FILE are required');
  process.exit(1);
}

const settings = readFileSync(settingsPath, 'utf8');
const discover = readFileSync(discoverPath, 'utf8');
if (settings.length > 20000 || discover.length > 20000) {
  console.error('report body too large');
  process.exit(1);
}

const body = `Report-only live checks.\n\n\`\`\`\n${settings}\n${discover}\n\`\`\`\n`;
const listed = spawnSync('gh', ['issue', 'list', '--search', 'Report-only live checks in:title', '--json', 'number'], { encoding: 'utf8' });
if (listed.status !== 0) {
  console.error(listed.stderr || listed.stdout || 'gh issue list failed');
  process.exit(listed.status ?? 1);
}

let issues = [];
try { issues = JSON.parse(listed.stdout || '[]'); } catch {
  console.error('gh issue list returned invalid JSON');
  process.exit(1);
}
if (!Array.isArray(issues)) {
  console.error('gh issue list returned a non-array');
  process.exit(1);
}

const num = issues[0]?.number;
const args = Number.isInteger(num)
  ? ['issue', 'comment', String(num), '--body', body]
  : ['issue', 'create', '--title', 'Report-only live checks', '--body', body];
const wrote = spawnSync('gh', args, { encoding: 'utf8' });
if (wrote.status !== 0) {
  console.error(wrote.stderr || wrote.stdout || 'gh issue write failed');
  process.exit(wrote.status ?? 1);
}
process.stdout.write(wrote.stdout || '');
