// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Per-file SHA-256 manifest shipped inside the package, and the offline check against it.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const MANIFEST = 'install-manifest.sha256';
const MAX_BYTES = 1024 * 1024;
const MAX_FILES = 10000;
const MAX_PATH = 512;

const sha256 = buf => createHash('sha256').update(buf).digest('hex');
const byCode = (a, b) => (a < b ? -1 : 1);

function safeName(name) {
  return name.length <= MAX_PATH && name !== MANIFEST && !name.includes('\\') && !/^[A-Za-z]:/.test(name)
    && name.split('/').every(part => part !== '' && part !== '.' && part !== '..');
}

export function formatManifest(entries) {
  return [...entries].sort(([a], [b]) => byCode(a, b)).map(([name, hex]) => `${hex}  ${name}\n`).join('');
}

export function parseManifest(text) {
  if (typeof text !== 'string' || text.length > MAX_BYTES) throw new Error('manifest is not text or is too large');
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (!lines.length) throw new Error('manifest is empty');
  if (lines.length > MAX_FILES) throw new Error('manifest lists too many files');
  const entries = new Map();
  for (const line of lines) {
    const m = /^([a-f0-9]{64}) {2}(.+)$/.exec(line);
    if (!m || !safeName(m[2]) || entries.has(m[2])) throw new Error(`manifest line rejected: ${line.slice(0, 100)}`);
    entries.set(m[2], m[1]);
  }
  return entries;
}

// Files and symlinks under dir, as forward-slash paths. Links are listed, never followed.
export function listFiles(dir, prefix = '', found = { files: [], links: [] }) {
  for (const name of readdirSync(join(dir, prefix))) {
    const rel = prefix ? `${prefix}/${name}` : name;
    const stat = lstatSync(join(dir, rel));
    if (stat.isSymbolicLink()) found.links.push(rel);
    else if (stat.isDirectory()) listFiles(dir, rel, found);
    else found.files.push(rel);
    if (found.files.length + found.links.length > MAX_FILES) throw new Error('folder holds too many files to verify');
  }
  return found;
}

// trusted: optional manifest file obtained outside the install (a signed release asset).
export function verifyTree({ dir, trusted }) {
  if (typeof dir !== 'string' || !dir) throw new Error('verify-install needs a folder');
  if (!existsSync(dir) || !lstatSync(dir).isDirectory()) throw new Error(`not a folder: ${dir}`);
  if (trusted !== undefined && !existsSync(trusted)) throw new Error(`manifest file not found: ${trusted}`);
  const inner = join(dir, MANIFEST);
  const hasInner = existsSync(inner) && lstatSync(inner).isFile();
  if (!hasInner && trusted === undefined) {
    return { ok: false, mode: 'no-manifest', files: 0, problems: [`missing: ${MANIFEST} (a source checkout has none; verify an installed package)`] };
  }
  const mode = trusted === undefined ? 'manifest' : 'trusted-manifest';
  const body = readFileSync(trusted ?? inner);
  let expected;
  try {
    expected = parseManifest(body.toString('utf8'));
  } catch (error) {
    return { ok: false, mode, files: 0, problems: [error.message] };
  }
  const { files, links } = listFiles(dir);
  const present = new Set(files.filter(name => name !== MANIFEST));
  const problems = links.map(name => `symlink: ${name}`);
  if (trusted !== undefined) {
    if (!hasInner) problems.push(`missing: ${MANIFEST}`);
    else if (sha256(readFileSync(inner)) !== sha256(body)) problems.push(`changed: ${MANIFEST}`);
  }
  for (const [name, hex] of expected) {
    if (!present.has(name)) problems.push(`missing: ${name}`);
    else if (sha256(readFileSync(join(dir, name))) !== hex) problems.push(`changed: ${name}`);
  }
  for (const name of present) if (!expected.has(name)) problems.push(`extra: ${name}`);
  problems.sort((a, b) => byCode(a.slice(a.indexOf(' ')), b.slice(b.indexOf(' '))));
  return { ok: problems.length === 0, mode, files: expected.size, problems };
}
