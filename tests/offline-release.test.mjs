// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// F2: install manifest, offline kit, reproducible pack and release signing. No network.
// Every check here has a planted-bad case (exit 1) and a clean case (exit 0).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { MANIFEST, formatManifest, listFiles, parseManifest, verifyTree } from '../packages/core/install-manifest.mjs';
import { buildManifest, removeManifest, writeManifest } from '../scripts/pack-manifest.mjs';
import { buildKit, readTarEntry } from '../scripts/offline-kit.mjs';
import { checkKitSums, hasExternalNetwork, verifyKit } from '../scripts/offline-verify.mjs';
import { cleanCopy, compareTarballs, packDir } from '../scripts/reproducible-pack.mjs';
import { offlinePageProblems } from '../scripts/offline-page-contract.mjs';
import { checkSigning } from '../scripts/check-signing.mjs';
import { npmCli, runNpm } from '../scripts/npm-cli.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const script = name => join(ROOT, 'scripts', name);
const node = (...args) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });
const temp = () => mkdtempSync(join(tmpdir(), 'es-f2-'));
const hex = data => createHash('sha256').update(data).digest('hex');

function tree(files) {
  const dir = temp();
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), body);
  }
  return dir;
}
const manifestOf = files => formatManifest(new Map(Object.entries(files).map(([n, b]) => [n, hex(b)])));
const FILES = { 'package.json': '{}\n', 'lib/a.mjs': 'export default 1;\n' };
const signed = () => tree({ ...FILES, [MANIFEST]: manifestOf(FILES) });

test('F2 parseManifest accepts its own format and rejects hostile input', () => {
  assert.equal(parseManifest(manifestOf(FILES)).size, 2);
  const h = 'a'.repeat(64);
  for (const bad of ['', '\n', 'nonsense\n', `${h} one-space\n`, `${h}  ../up\n`, `${h}  a/../b\n`, `${h}  /abs\n`, `${h}  C:/x\n`, `${h}  a\\b\n`, `${h}  a//b\n`, `${h}  ./a\n`,
    `${h}  ${MANIFEST}\n`, `${h}  a\n${h}  a\n`, `${h}  ${'x'.repeat(600)}\n`, 'x'.repeat(2 * 1024 * 1024)]) {
    assert.throws(() => parseManifest(bad), /manifest/, JSON.stringify(bad.slice(0, 90)));
  }
  assert.throws(() => parseManifest(Array.from({ length: 10001 }, (_, i) => `${h}  f${i}`).join('\n')), /too many/);
  assert.throws(() => parseManifest(42), /manifest/);
});

test('F2 verifyTree is clean on an untouched tree', () => {
  const result = verifyTree({ dir: signed() });
  assert.deepEqual(result, { ok: true, mode: 'manifest', files: 2, problems: [] });
});

test('F2 verifyTree names changed, missing and extra files', () => {
  const dir = signed();
  appendFileSync(join(dir, 'lib/a.mjs'), '// x\n');
  rmSync(join(dir, 'package.json'));
  writeFileSync(join(dir, 'lib/planted.mjs'), 'x');
  const result = verifyTree({ dir });
  assert.equal(result.ok, false);
  assert.deepEqual(result.problems, ['changed: lib/a.mjs', 'extra: lib/planted.mjs', 'missing: package.json']);
});

test('F2 verifyTree fails without a manifest, with a broken one, or for a missing folder', () => {
  const none = verifyTree({ dir: tree(FILES) });
  assert.equal(none.ok, false);
  assert.equal(none.mode, 'no-manifest');
  assert.equal(verifyTree({ dir: tree({ ...FILES, [MANIFEST]: 'junk\n' }) }).ok, false);
  assert.throws(() => verifyTree({ dir: join(temp(), 'nope') }), /not a folder/);
  assert.throws(() => verifyTree({ dir: '' }), /folder/);
  assert.throws(() => verifyTree({ dir: signed(), trusted: join(temp(), 'nope') }), /manifest file/);
});

test('F2 a trusted manifest catches a rewritten file plus rewritten inner manifest', () => {
  const trusted = join(temp(), 'trusted.sha256');
  writeFileSync(trusted, manifestOf(FILES));
  const dir = signed();
  assert.equal(verifyTree({ dir, trusted }).ok, true);
  assert.equal(verifyTree({ dir, trusted }).mode, 'trusted-manifest');
  const evil = { ...FILES, 'lib/a.mjs': 'export default 2;\n' };
  writeFileSync(join(dir, 'lib/a.mjs'), evil['lib/a.mjs']);
  writeFileSync(join(dir, MANIFEST), manifestOf(evil));
  assert.equal(verifyTree({ dir }).ok, true, 'the inner manifest alone cannot see this');
  assert.deepEqual(verifyTree({ dir, trusted }).problems, [`changed: ${MANIFEST}`, 'changed: lib/a.mjs']);
  rmSync(join(dir, MANIFEST));
  assert.ok(verifyTree({ dir, trusted }).problems.includes(`missing: ${MANIFEST}`));
});

test('F2 symlinks inside the tree are reported, never followed', t => {
  const dir = signed();
  try { symlinkSync(temp(), join(dir, 'link'), 'junction'); } catch { t.skip('links not permitted here'); return; }
  assert.deepEqual(listFiles(dir).links, ['link']);
  assert.deepEqual(verifyTree({ dir }).problems, ['symlink: link']);
});

test('F2 verify-install CLI exits 0 when clean and 1 when tampered', () => {
  const cli = join(ROOT, 'packages/cli/evalsutra.mjs');
  const dir = signed();
  const run = (...a) => node(cli, 'verify-install', '--dir', dir, '--json', ...a);
  assert.equal(run().status, 0);
  const trusted = join(temp(), 'm');
  writeFileSync(trusted, manifestOf(FILES));
  assert.equal(run('--manifest', trusted).status, 0);
  appendFileSync(join(dir, 'package.json'), ' ');
  const bad = run();
  assert.equal(bad.status, 1, bad.stdout);
  assert.match(bad.stdout, /changed: package\.json/);
  assert.equal(run('--manifest').status, 1);
  assert.equal(node(cli, 'verify-install', '--dir', tree(FILES)).status, 1);
});

test('F2 pack-manifest writes a manifest of exactly the packed files and removes it', () => {
  const dir = tree({ 'package.json': JSON.stringify({ name: 'f2-fixture', version: '1.0.0', files: ['lib', MANIFEST] }), 'lib/a.mjs': 'export {};\n', 'not-packed.txt': 'x' });
  writeManifest(dir);
  assert.deepEqual([...parseManifest(readFileSync(join(dir, MANIFEST), 'utf8')).keys()], ['lib/a.mjs', 'package.json']);
  assert.equal(buildManifest(dir), readFileSync(join(dir, MANIFEST), 'utf8'));
  removeManifest(dir);
  assert.equal(existsSync(join(dir, MANIFEST)), false);
  removeManifest(dir);
  assert.equal(node(script('pack-manifest.mjs'), '--root', dir).status, 0);
  assert.equal(node(script('pack-manifest.mjs'), '--root', dir, '--clean').status, 0);
  assert.equal(node(script('pack-manifest.mjs'), '--root', join(dir, 'nope')).status, 1);
});

test('F2 npm helper finds npm and reports a failed command', () => {
  assert.ok(existsSync(npmCli()));
  assert.throws(() => npmCli('/nowhere/node'), /npm-cli\.js not found/);
  assert.throws(() => runNpm(['no-such-command'], temp()), /npm no-such-command failed/);
});

test('F2 readTarEntry reads one entry and refuses junk', () => {
  const header = Buffer.alloc(512);
  header.write('package/x.txt', 0);
  header.write('00000000005\0', 124);
  const tgz = gzipSync(Buffer.concat([header, Buffer.from('hello'.padEnd(512, '\0')), Buffer.alloc(1024)]));
  assert.equal(readTarEntry(tgz, 'package/x.txt').toString(), 'hello');
  assert.equal(readTarEntry(tgz, 'package/none'), null);
  assert.throws(() => readTarEntry(Buffer.from('junk'), 'x'));
});

test('F2 reproducible pack: two clean copies match, a planted difference exits 1', () => {
  const src = tree({ 'package.json': JSON.stringify({ name: 'f2-repro', version: '1.0.0' }), 'index.js': '1;\n' });
  const a = temp();
  const b = temp();
  cleanCopy(src, a, ['package.json', 'index.js'], 1_000_000_000);
  cleanCopy(src, b, ['package.json', 'index.js'], 1_700_000_000);
  assert.equal(compareTarballs(packDir(a, temp()), packDir(b, temp())).ok, true);
  assert.equal(node(script('reproducible-pack.mjs'), '--a', a, '--b', b).status, 0);
  appendFileSync(join(b, 'index.js'), '2;\n');
  const bad = node(script('reproducible-pack.mjs'), '--a', a, '--b', b);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /mismatch/);
  assert.equal(node(script('reproducible-pack.mjs'), '--a', a).status, 1);
});

test('F2 offline-verify detects whether a network interface exists', () => {
  assert.equal(hasExternalNetwork({ lo: [{ internal: true }] }), false);
  assert.equal(hasExternalNetwork({}), false);
  assert.equal(hasExternalNetwork({ eth0: [{ internal: false }] }), true);
});

// One real kit build is shared by the kit tests below.
let kit;
const realKit = () => {
  if (!kit) { kit = temp(); buildKit({ out: kit }); }
  return kit;
};

test('F2 offline kit holds tarball, manifest, SBOM and sums', () => {
  const dir = realKit();
  const names = readdirSync(dir).sort();
  assert.equal(names.length, 4, names.join());
  assert.ok(names.includes('SHA256SUMS'));
  assert.ok(names.some(n => n.endsWith('.tgz')) && names.some(n => n.endsWith('.manifest.sha256')) && names.some(n => n.endsWith('.cdx.json')));
  assert.deepEqual(checkKitSums(dir).problems, []);
  assert.equal(existsSync(join(ROOT, MANIFEST)), false, 'postpack must remove the manifest');
});

test('F2 kit installs offline, verify-install exits 0, and a tampered file exits 1', () => {
  const result = verifyKit({ kit: realKit() });
  assert.deepEqual(result.steps, ['sums', 'install', 'verify-install', 'verify-install --manifest', 'demo', 'tampered file rejected']);
  const cli = node(script('offline-verify.mjs'), realKit());
  assert.equal(cli.status, 0, cli.stderr);
});

test('F2 a tampered or incomplete kit exits 1 before install', () => {
  const copy = temp();
  cpSync(realKit(), copy, { recursive: true });
  appendFileSync(join(copy, readdirSync(copy).find(n => n.endsWith('.tgz'))), 'x');
  const bad = node(script('offline-verify.mjs'), copy);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /changed: evalsutra-/);
  writeFileSync(join(copy, 'planted'), 'x');
  assert.ok(checkKitSums(copy).problems.includes('unlisted: planted'));
  rmSync(join(copy, readdirSync(copy).find(n => n.endsWith('.tgz'))));
  assert.ok(checkKitSums(copy).problems.some(p => p.startsWith('missing: ')));
  assert.equal(node(script('offline-verify.mjs'), temp()).status, 1);
  assert.equal(node(script('offline-verify.mjs')).status, 1);
  assert.throws(() => verifyKit({ kit: realKit(), requireNoNetwork: true, interfaces: { eth0: [{ internal: false }] } }), /network is reachable/);
});

test('F2 release signing docs and workflow agree; a planted drift exits 1', () => {
  assert.deepEqual(checkSigning(ROOT), []);
  assert.equal(node(script('check-signing.mjs')).status, 0);
  const copy = temp();
  for (const f of ['README.md', 'SECURITY.md', '.github/workflows/release.yml', 'documents/evalsutra/22-offline-install.md']) cpSync(join(ROOT, f), join(copy, f));
  const sec = join(copy, 'SECURITY.md');
  writeFileSync(sec, readFileSync(sec, 'utf8').replaceAll('token.actions.githubusercontent.com', 'example.invalid'));
  const wf = join(copy, '.github/workflows/release.yml');
  writeFileSync(wf, readFileSync(wf, 'utf8').replace(/cosign-installer@[0-9a-f]{40}/, 'cosign-installer@v4'));
  const bad = node(script('check-signing.mjs'), '--root', copy);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /SECURITY\.md/);
  assert.match(bad.stderr, /cosign-installer/);
});

test('F2 offline page contract reports planted defects and passes a good page', () => {
  const good = { diagram: true, overflow: 0, text: 'cosign verify-blob verify-install "ok": false' };
  assert.deepEqual(offlinePageProblems(good), []);
  assert.equal(offlinePageProblems({ diagram: false, overflow: 12, text: '' }).length, 5);
});
