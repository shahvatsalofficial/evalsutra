#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-79: tell IndexNow search engines that Pages changed. Report only: a failed ping never fails a deploy.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT, isMain } from './gen-lib.mjs';
import { seoConfig, indexNowBody } from './seo-lib.mjs';

export const ENDPOINT = 'https://api.indexnow.org/indexnow';

export function siteFiles(root) {
  return [...readdirSync(join(root, 'documents/evalsutra/html')).filter(n => n.endsWith('.html')), 'evidence/README.html'];
}

export async function ping(body, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
    return { ok: res.status === 200 || res.status === 202, status: res.status };
  } catch (e) {
    return { ok: false, status: 0, error: String(e.message || e) };
  }
}

if (isMain(import.meta.url)) {
  const body = indexNowBody(seoConfig(REPO_ROOT), siteFiles(REPO_ROOT));
  if (process.argv.includes('--dry-run')) {
    console.log(JSON.stringify(body, null, 2));
  } else {
    const r = await ping(body);
    console.log(r.ok ? `indexnow ok: ${body.urlList.length} urls (${r.status})` : `indexnow report: ping not accepted (${r.status}${r.error ? ` ${r.error}` : ''})`);
  }
}
