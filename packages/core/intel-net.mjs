// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Opt-in intel update. The only module allowed to use the network.
import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBundle } from './intel.mjs';
import { sha256 } from './security.mjs';
import { verifyBytes } from './sign.mjs';

export async function updateBundle({ from, dest, network = false, url } = {}) {
  if (!dest) throw new Error('--out directory is required');
  mkdirSync(dest, { recursive: true });
  if (from) {
    for (const name of ['bundle.json', 'bundle.sig', 'pubkey.pem', 'bundle.sha256']) {
      const src = join(from, name);
      if (existsSync(src)) copyFileSync(src, join(dest, name));
    }
  } else if (network) {
    if (!url || !/^https:\/\//.test(url)) throw new Error('intel update --network needs an https --url');
    const res = await fetch(url);
    if (!res.ok) throw new Error(`intel update failed: HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 5_000_000) throw new Error('intel update refused: download too large');
    if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error('intel update refused: not a zip');
    writeFileSync(join(dest, 'bundle.zip'), buf);
    return { status: 'downloaded', bytes: buf.length, note: 'Extract the zip, then verify with intel status --dir' };
  } else {
    throw new Error('intel update needs --from <dir> or explicit --network');
  }
  const check = loadBundle({ dir: dest });
  if (check.status === 'refused' || check.status === 'not_checked') {
    const err = new Error(`intel update refused: ${check.reason}`);
    err.exitCode = 4;
    throw err;
  }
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
