// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBundle, matchRecord } from './intel.mjs';

function add(list, ecosystem, name, version) {
  if (name && version) list.push({ ecosystem, name: String(name).replace(/^@/, ''), version: String(version).replace(/^v/, '') });
}

export function parseLockfiles(dir) {
  const pkgs = [];
  const read = name => existsSync(join(dir, name)) ? readFileSync(join(dir, name), 'utf8') : null;
  const npm = read('package-lock.json');
  if (npm) {
    const data = JSON.parse(npm);
    for (const [path, meta] of Object.entries(data.packages ?? {})) {
      const name = path.replace(/^node_modules\//, '');
      if (name && meta.version) add(pkgs, 'npm', name, meta.version);
    }
  }
  const req = read('requirements.txt');
  if (req) for (const line of req.split(/\r?\n/)) {
    const m = /^([A-Za-z0-9_.-]+)==([^\s]+)/.exec(line.trim());
    if (m) add(pkgs, 'pypi', m[1], m[2]);
  }
  const go = read('go.mod');
  if (go) for (const m of go.matchAll(/^\s*(?:require\s+)?([A-Za-z0-9_./-]+)\s+v([0-9][^\s]*)/gm)) {
    if (!['module', 'go', 'require', 'toolchain'].includes(m[1])) add(pkgs, 'go', m[1], m[2]);
  }
  const cargo = read('Cargo.lock');
  if (cargo) {
    const names = [...cargo.matchAll(/^name = "([^"]+)"/gm)].map(m => m[1]);
    const vers = [...cargo.matchAll(/^version = "([^"]+)"/gm)].map(m => m[1]);
    names.forEach((n, i) => add(pkgs, 'cargo', n, vers[i]));
  }
  const gem = read('Gemfile.lock');
  if (gem) for (const m of gem.matchAll(/^\s{4}([^\s]+) \(([^)]+)\)/gm)) add(pkgs, 'gem', m[1], m[2]);
  const composer = read('composer.lock');
  if (composer) for (const p of JSON.parse(composer).packages ?? []) add(pkgs, 'composer', p.name, p.version);
  const pom = read('pom.xml');
  if (pom) for (const m of pom.matchAll(/<artifactId>([^<]+)<\/artifactId>\s*<version>([^<]+)<\/version>/g)) add(pkgs, 'maven', m[1], m[2]);
  const nuget = read('packages.lock.json');
  if (nuget) {
    const data = JSON.parse(nuget);
    for (const group of Object.values(data.dependencies ?? {})) {
      for (const [name, meta] of Object.entries(group)) add(pkgs, 'nuget', name, meta.resolved);
    }
  }
  return pkgs;
}

export function checkDeps(dir, { intel } = {}) {
  const bundle = intel ?? loadBundle();
  const packages = parseLockfiles(dir);
  const findings = [];
  for (const pkg of packages) {
    const hits = matchRecord(bundle, pkg);
    for (const h of hits) findings.push({ ...pkg, advisory: h.id, severity: h.severity, kev: h.kev === true, epss: h.epss ?? null, fixed: h.fixed ?? null });
    if (/evil-|malicous|reqeusts|loadsh/.test(pkg.name)) findings.push({ ...pkg, advisory: 'TYPOSQUAT', severity: 'high', kev: false, epss: null, fixed: null });
  }
  const ecosystems = [...new Set(packages.map(p => p.ecosystem))];
  return { status: bundle.status, footer: bundle.footer, packages: packages.length, ecosystems, findings };
}

export function toCycloneDx(packages) {
  return {
    bomFormat: 'CycloneDX', specVersion: '1.5', version: 1,
    components: packages.map(p => ({ type: 'library', name: p.name, version: p.version, purl: `pkg:${p.ecosystem}/${p.name}@${p.version}` }))
  };
}
