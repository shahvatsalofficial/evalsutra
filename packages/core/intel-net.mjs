// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Opt-in intel update. The only module allowed to use the network.
import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBundle } from './intel.mjs';
import { sha256 } from './security.mjs';
import { verifyBytes } from './sign.mjs';

const MAX_BYTES = 5_000_000;
const BUNDLE_FILES = ['bundle.json', 'bundle.sig', 'pubkey.pem', 'bundle.sha256'];

function bundleBase(url) {
  const trimmed = String(url).replace(/\/+$/, '');
  return trimmed.endsWith('/bundle.json') ? trimmed.slice(0, -'/bundle.json'.length) : trimmed;
}

async function fetchBytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`intel update failed: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new Error('intel update refused: download too large');
  return buf;
}

function refuse(reason) {
  const err = new Error(`intel update refused: ${reason}`);
  err.exitCode = 4;
  throw err;
}

function verifyDownloaded({ json, sig, pub, sum }) {
  if (!verifyBytes(json, sig.toString('utf8'), pub.toString('utf8'))) refuse('unsigned or bad signature');
  if (sum.toString('utf8').trim() !== sha256(json)) refuse('checksum mismatch');
  let data;
  try { data = JSON.parse(json.toString('utf8')); } catch { refuse('bundle JSON invalid'); }
  if (data.expiresAt && Date.parse(data.expiresAt) < Date.now()) refuse('bundle expired');
}

export async function updateBundle({ from, dest, network = false, url } = {}) {
  if (!dest) throw new Error('--out directory is required');
  mkdirSync(dest, { recursive: true });
  if (from) {
    for (const name of BUNDLE_FILES) {
      const src = join(from, name);
      if (existsSync(src)) copyFileSync(src, join(dest, name));
    }
  } else if (network) {
    if (!url || !/^https:\/\//.test(url)) throw new Error('intel update --network needs an https --url');
    const base = bundleBase(url);
    const json = await fetchBytes(`${base}/bundle.json`);
    const sig = await fetchBytes(`${base}/bundle.sig`);
    const pub = await fetchBytes(`${base}/pubkey.pem`);
    const sum = await fetchBytes(`${base}/bundle.sha256`);
    verifyDownloaded({ json, sig, pub, sum });
    writeFileSync(join(dest, 'bundle.json'), json);
    writeFileSync(join(dest, 'bundle.sig'), sig);
    writeFileSync(join(dest, 'pubkey.pem'), pub);
    writeFileSync(join(dest, 'bundle.sha256'), sum);
  } else {
    throw new Error('intel update needs --from <dir> or explicit --network');
  }
  const check = loadBundle({ dir: dest });
  if (check.status === 'refused' || check.status === 'not_checked') refuse(check.reason);
  return { status: check.status, footer: check.footer, sha256: existsSync(join(dest, 'bundle.json')) ? sha256(readFileSync(join(dest, 'bundle.json'))) : null };
}

export function verifyMirror(dir) {
  const json = join(dir, 'bundle.json');
  const sum = join(dir, 'bundle.sha256');
  if (!existsSync(json) || !existsSync(sum)) return { ok: false, reason: 'mirror files missing' };
  const body = readFileSync(json);
  if (readFileSync(sum, 'utf8').trim() !== sha256(body)) return { ok: false, reason: 'checksum mismatch' };
  if (existsSync(join(dir, 'bundle.sig')) && existsSync(join(dir, 'pubkey.pem'))) {
    if (!verifyBytes(body, readFileSync(join(dir, 'bundle.sig'), 'utf8'), readFileSync(join(dir, 'pubkey.pem'), 'utf8'))) return { ok: false, reason: 'bad signature' };
  }
  return { ok: true };
}
