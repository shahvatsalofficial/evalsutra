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

export function postPublishCheck({ installed, demoExit, verifyExit }) {
  if (!installed) return { ok: false, reason: 'install failed' };
  if (demoExit !== 0) return { ok: false, reason: 'demo failed' };
  if (verifyExit !== 0) return { ok: false, reason: 'verify failed' };
  return { ok: true, reason: 'clean' };
}

if (process.argv[1] && process.argv[1].endsWith('safety-net.mjs')) {
  const mode = process.argv[2];
  const input = JSON.parse(process.argv[3] || '{}');
  const fn = { publish: publishDecision, catchup: catchUpDecision, redmain: redMainDecision, postpublish: postPublishCheck }[mode];
  if (!fn) {
    console.error('usage: node scripts/safety-net.mjs publish|catchup|redmain|postpublish JSON');
    process.exit(1);
  }
  const out = fn(input);
  console.log(JSON.stringify(out));
  if (mode === 'publish') process.exit(out.publish ? 0 : 1);
  if (mode === 'postpublish') process.exit(out.ok ? 0 : 1);
  process.exit(0);
}
