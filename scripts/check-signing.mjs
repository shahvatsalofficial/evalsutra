#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fails when the documented verify command drifts from what release.yml signs. Usage: [--root dir]
// This is a static check; it does not sign or verify anything.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ISSUER = 'https://token.actions.githubusercontent.com';
const IDENTITY = 'https://github.com/shahvatsalofficial/evalsutra/.github/workflows/release.yml@refs/tags/vX.Y.Z';
const DOCS = ['README.md', 'SECURITY.md', 'documents/evalsutra/22-offline-install.md'];
const DOC_NEEDS = ['cosign verify-blob', '--bundle SHA256SUMS.sigstore.json', `--certificate-identity ${IDENTITY}`, `--certificate-oidc-issuer ${ISSUER}`, '--trusted-root trusted_root.json'];
const WORKFLOW_NEEDS = [
  [/sigstore\/cosign-installer@[0-9a-f]{40}\b/, 'cosign-installer pinned by commit SHA'],
  [/cosign-release: 'v\d+\.\d+\.\d+'/, 'a fixed cosign-release'],
  [/cosign sign-blob --yes --bundle "\$KIT\/SHA256SUMS\.sigstore\.json" "\$KIT\/SHA256SUMS"/, 'cosign sign-blob of SHA256SUMS'],
  [/cosign verify-blob/, 'a verify-blob of the new bundle'],
  [/id-token: write/, 'id-token: write for keyless signing']
];

export function checkSigning(root) {
  const read = path => readFileSync(join(root, path), 'utf8');
  const errors = [];
  for (const doc of DOCS) {
    const body = read(doc);
    for (const need of DOC_NEEDS) if (!body.includes(need)) errors.push(`${doc}: missing "${need}"`);
  }
  const workflow = read('.github/workflows/release.yml');
  for (const [pattern, label] of WORKFLOW_NEEDS) if (!pattern.test(workflow)) errors.push(`release.yml: missing ${label}`);
  return errors;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const at = process.argv.indexOf('--root');
    const errors = checkSigning(at > 0 ? resolve(process.argv[at + 1] ?? '') : ROOT);
    if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
    console.log('signing docs ok: identity, issuer and verify command match release.yml');
  } catch (error) {
    console.error(`check-signing: ${error.message}`);
    process.exit(1);
  }
}
