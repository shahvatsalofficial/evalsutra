// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toHtml } from '../packages/reporters/index.mjs';
import { readJson } from '../packages/core/evaluate.mjs';
import { svgProblems, checkBrand } from '../scripts/check-brand.mjs';
import { buildBrandZip } from '../scripts/brand-zip.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('brand kit check passes clean and planted SVG script fails', () => {
  assert.deepEqual(checkBrand(root), []);
  assert.ok(svgProblems('<svg xmlns="http://www.w3.org/2000/svg"><script>x</script></svg>').length > 0);
  const bad = spawnSync(process.execPath, [join(root, 'scripts/check-brand.mjs'), '--planted-bad'], { encoding: 'utf8', cwd: root });
  assert.equal(bad.status, 1);
  const good = spawnSync(process.execPath, [join(root, 'scripts/check-brand.mjs')], { encoding: 'utf8', cwd: root });
  assert.equal(good.status, 0, good.stderr);
});

test('brand zip is a store archive with the Drive mark', () => {
  const buf = buildBrandZip();
  assert.equal(buf.subarray(0, 2).toString(), 'PK');
  assert.ok(buf.includes(Buffer.from('svg/logo-mark.svg')));
  assert.ok(existsSync(join(root, 'documents/evalsutra/html/assets/evalsutra-brand-kit.zip')));
});

test('Pages home and brand page keep logo, favicon, manifest, and zip', () => {
  const home = readFileSync(join(root, 'documents/evalsutra/html/index.html'), 'utf8');
  const brand = readFileSync(join(root, 'documents/evalsutra/html/17-brand.html'), 'utf8');
  assert.match(home, /assets\/favicon\.svg/);
  assert.match(home, /logo-light/);
  assert.match(home, /<svg/);
  assert.match(brand, /6\.33:1/);
  assert.match(brand, /evalsutra-brand-kit\.zip/);
  assert.match(brand, /Mix/);
});

test('HTML report carries logo, data-URI favicon, and print mark', () => {
  const html = toHtml(readJson(join(root, 'fixtures/reports/0.8.0-demo.json')));
  assert.match(html, /logo-mark/);
  assert.match(html, /data:image\/svg\+xml;base64,/);
  assert.match(html, /logo-print/);
  assert.doesNotMatch(html, /<script\b/i);
});
