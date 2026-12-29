#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline decisions for publish, catch-up, red-main, and post-publish checks.

export function publishDecision({ gate, versionOnNpm }) {
  if (gate !== 'success') return { publish: false, reason: 'gate red or missing' };
  if (versionOnNpm === true) return { publish: false, reason: 'version already on npm' };
  return { publish: true, reason: 'gate green' };
}

export function catchUpDecision({ hasGateResult }) {
  return hasGateResult ? { dispatch: false } : { dispatch: true, jobs: ['ci-gate', 'pages', 'release'] };
}

export function redMainDecision({ gate, actor, existingIssue, previousOpen }) {
  if (gate === 'success') return { openIssue: false, closeIssue: previousOpen === true, revertPr: false };
  const bot = actor === 'github-actions[bot]' || actor === 'dependabot[bot]';
  return {
    openIssue: existingIssue ? false : true,
    closeIssue: false,
    revertPr: bot,
    duplicate: existingIssue === true
  };
}

export function revertMergeDecision({ gate, branch }) {
  if (!/^revert-red-main-[0-9a-f]{7}$/.test(String(branch || ''))) return { merge: false, reason: 'not a revert branch' };
  if (gate !== 'success') return { merge: false, reason: 'gate red or missing' };
  return { merge: true, reason: 'gate green' };
}

export function postPublishCheck({ installed, demoExit, verifyExit }) {
  if (!installed) return { ok: false, reason: 'install failed' };
  if (demoExit !== 0) return { ok: false, reason: 'demo failed' };
  if (verifyExit !== 0) return { ok: false, reason: 'verify failed' };
  return { ok: true, reason: 'clean' };
}

if (process.argv[1] && process.argv[1].endsWith('safety-net.mjs')) {
  const mode = process.argv[2];
  const fns = { publish: publishDecision, catchup: catchUpDecision, redmain: redMainDecision, revert: revertMergeDecision, postpublish: postPublishCheck };
  const fn = Object.hasOwn(fns, mode) ? fns[mode] : null;
  const raw = process.argv[3] || '{}';
  let input = null;
  if (raw.startsWith('{')) {
    try { if (raw.length <= 4096) input = JSON.parse(raw); } catch { input = null; }
  } else {
    input = {};
    for (const pair of process.argv.slice(3)) {
      const m = /^([A-Za-z]{1,32})=([\w.\[\]-]{0,64})$/.exec(pair);
      if (!m) { input = null; break; }
      const v = m[2];
      input[m[1]] = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? Number(v) : v;
    }
  }
  if (!fn || !input || typeof input !== 'object' || Array.isArray(input)) {
    console.error('usage: node scripts/safety-net.mjs publish|catchup|redmain|revert|postpublish JSON');
    process.exit(1);
  }
  const out = fn(input);
  console.log(JSON.stringify(out));
  if (mode === 'publish') process.exit(out.publish ? 0 : 1);
  if (mode === 'postpublish') process.exit(out.ok ? 0 : 1);
  process.exit(0);
}
