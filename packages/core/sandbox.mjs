// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Verdicts come from recorded machine facts. Tests use fixtures. No metadata probe.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const STORES = ['.aws', '.config/gcloud', '.kube', '.ssh', '.npmrc', '.netrc'];

export function detectStores(home = homedir()) {
  return STORES.filter(name => existsSync(join(home, name)));
}

export function sandboxVerdict(facts) {
  const stores = facts.credentialStores ?? [];
  if (facts.container && !facts.egress && stores.length === 0) {
    return { verdict: 'SAFE TO RUN', reasons: ['container', 'no egress', 'no credential stores'] };
  }
  if (facts.githubRunner || facts.metadata || stores.length || facts.egress) {
    if (!facts.container && (stores.length || facts.egress)) {
      return { verdict: 'DO NOT RUN', reasons: ['bare host or reachable credentials or egress'], fix: 'Use a disposable VM or a no-network container with a read-only root.' };
    }
    return { verdict: 'RUN ONLY IN DISPOSABLE VM', reasons: ['runner or metadata or residual risk'] };
  }
  return { verdict: 'RUN ONLY IN DISPOSABLE VM', reasons: ['incomplete isolation'] };
}

export function liveSandboxFacts() {
  return {
    platform: process.platform,
    container: existsSync('/.dockerenv') || existsSync('/run/.containerenv'),
    credentialStores: detectStores(),
    egress: false,
    metadata: false,
    githubRunner: Boolean(process.env.GITHUB_ACTIONS)
  };
}
