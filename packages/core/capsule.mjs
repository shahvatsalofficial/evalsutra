// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { mkdirSync, readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { redact, sha256 } from './security.mjs';
import { atomicWrite } from './atomic.mjs';

export const CAPSULE_NOTE = 'INTEGRITY ONLY, NOT AUTHENTICATED';

// Repro capsule: redacted inputs + report + per-file SHA-256 manifest. Integrity check only; not signed, so not tamper-proof.
export function exportCapsule({ outDir, files, meta, force = false }) {
  mkdirSync(outDir, { recursive: true });
  const entries = {};
  for (const [name, text] of Object.entries(files)) {
    const body = redact(text);
    atomicWrite(join(outDir, name), body, { force });
    entries[name] = sha256(body);
  }
  const manifest = { schemaVersion: 1, kind: 'repro-capsule', meta, files: entries, signed: false, note: CAPSULE_NOTE };
  const body = JSON.stringify(manifest, null, 2) + '\n';
  atomicWrite(join(outDir, 'manifest.json'), body, { force });
  return { ...manifest, manifestDigest: sha256(body) };
}

export function verifyCapsule(dir, { expectDigest } = {}) {
  const mpath = join(dir, 'manifest.json');
  if (!existsSync(mpath)) throw new Error('manifest.json missing');
  const raw = readFileSync(mpath);
  const manifest = JSON.parse(raw.toString('utf8'));
  const problems = [];
  if (expectDigest && sha256(raw) !== expectDigest && sha256(raw.toString('utf8')) !== expectDigest) problems.push('manifest digest mismatch');
  const listed = new Set(Object.keys(manifest.files ?? {}));
  for (const [name, hash] of Object.entries(manifest.files ?? {})) {
    if (name.includes('/') || name.includes('\\') || name.includes('..')) { problems.push(`${name}: illegal path`); continue; }
    const p = join(dir, name);
    if (!existsSync(p)) problems.push(`${name}: missing`);
    else if (sha256(readFileSync(p)) !== hash) problems.push(`${name}: hash mismatch`);
  }
  for (const name of readdirSync(dir)) {
    if (name === 'manifest.json') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { problems.push(`${name}: unexpected directory`); continue; }
    if (!listed.has(name)) problems.push(`${name}: unlisted file`);
  }
  return { ok: problems.length === 0, problems, note: CAPSULE_NOTE, signed: false };
}
