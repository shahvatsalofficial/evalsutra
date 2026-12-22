// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline intelligence bundle. Network is not used here.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../cli/install.mjs';
import { sha256 } from './security.mjs';
import { verifyBytes } from './sign.mjs';

export const STALE_DAYS = 14;

export function bundlePaths(root = ROOT) {
  return {
    json: join(root, 'intel', 'bundle.json'),
    sig: join(root, 'intel', 'bundle.sig'),
    pub: join(root, 'intel', 'pubkey.pem'),
    sum: join(root, 'intel', 'bundle.sha256')
  };
}

export function loadBundle({ root = ROOT, now = Date.now(), dir } = {}) {
  const paths = dir ? {
    json: join(dir, 'bundle.json'), sig: join(dir, 'bundle.sig'), pub: join(dir, 'pubkey.pem'), sum: join(dir, 'bundle.sha256')
  } : bundlePaths(root);
  if (!existsSync(paths.json) || !existsSync(paths.sig) || !existsSync(paths.pub)) {
    return { status: 'not_checked', reason: 'bundle missing', records: [], footer: 'intel bundle not_checked' };
  }
  const body = readFileSync(paths.json);
  const sig = readFileSync(paths.sig, 'utf8');
  const pub = readFileSync(paths.pub, 'utf8');
  if (!verifyBytes(body, sig, pub)) return { status: 'refused', reason: 'unsigned or bad signature', records: [], footer: 'intel bundle refused' };
  if (existsSync(paths.sum) && readFileSync(paths.sum, 'utf8').trim() !== sha256(body)) {
    return { status: 'refused', reason: 'checksum mismatch', records: [], footer: 'intel bundle refused' };
  }
  let data;
  try { data = JSON.parse(body.toString('utf8')); } catch { return { status: 'refused', reason: 'bundle JSON invalid', records: [], footer: 'intel bundle refused' }; }
  if (data.expiresAt && Date.parse(data.expiresAt) < now) return { status: 'refused', reason: 'bundle expired', records: [], footer: 'intel bundle refused' };
  const ageDays = data.bundleDate ? Math.floor((now - Date.parse(data.bundleDate)) / 86400000) : null;
  const stale = ageDays !== null && ageDays > STALE_DAYS;
  return {
    status: stale ? 'stale' : 'ok',
    bundleDate: data.bundleDate ?? null,
    ageDays,
    records: Array.isArray(data.records) ? data.records : [],
    footer: `intel bundle ${data.bundleDate ?? 'unknown'}, ${ageDays ?? '?'} ${ageDays === 1 ? 'day' : 'days'} old${stale ? ', stale' : ''}`
  };
}

export function matchRecord(bundle, { ecosystem, name, version }) {
  if (!bundle || bundle.status === 'not_checked' || bundle.status === 'refused') return [];
  return bundle.records.filter(r => (!ecosystem || r.ecosystem === ecosystem) && r.name === name && (!version || !r.version || r.version === version || String(r.version).startsWith('<')));
}

export function intelStatus(opts) {
  const b = loadBundle(opts);
  return { status: b.status, bundleDate: b.bundleDate ?? null, ageDays: b.ageDays ?? null, records: b.records.length, footer: b.footer, reason: b.reason ?? null };
}
