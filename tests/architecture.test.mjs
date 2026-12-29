// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, runScript, withCopy } from './helpers/copy-repo.mjs';
import { dependencyErrors } from '../scripts/check-architecture.mjs';
import { toMermaid, parseMermaid, toSvg, chartText, figure } from '../scripts/flowchart.mjs';
import { diagramFiles, findBrowser } from '../scripts/render-diagrams.mjs';

const PATHS = ['ARCHITECTURE.md', 'data/architecture.json', 'docs/architecture', 'docs/adr', 'packages', 'README.md', 'documents/evalsutra/23-architecture.md', 'documents/evalsutra/html/23-architecture.html', '.github/workflows/diagrams.yml'];

test('OSC-144 architecture check passes clean and fails on planted faults', () => {
  const clean = runScript('scripts/check-architecture.mjs');
  assert.equal(clean.status, 0, clean.stderr);
  withCopy(PATHS, ({ dir, edit }) => {
    assert.equal(runScript('scripts/check-architecture.mjs', [], dir).status, 0);
    writeFileSync(join(dir, 'packages/core/extra.mjs'), 'export const x = 1;\n');
    edit('docs/architecture/parts.mmd', t => t.replace('args.mjs', 'ghost.mjs'));
    edit('docs/architecture/context.mmd', t => `${t}  ???\n`);
    edit('packages/core/stats.mjs', t => `import './evaluate.mjs';\n${t}`);
    edit('packages/reporters/theme.mjs', t => `import '../core/intel-net.mjs';\n${t}`);
    edit('docs/adr/001-offline.md', t => t.replace('- Decision:', '- Choice:'));
    const bad = runScript('scripts/check-architecture.mjs', [], dir);
    assert.equal(bad.status, 1);
    for (const want of [/no entry for packages\/core\/extra\.mjs/, /missing module packages\/cli\/ghost\.mjs/, /context\.mmd: unsupported/, /cycle:/, /reporters-not-to-core/, /must not import opt-in module/, /reaches opt-in module/, /001-offline\.md missing Decision/]) assert.match(bad.stderr, want);
  });
  withCopy(PATHS, ({ dir, edit }) => {
    edit('ARCHITECTURE.md', t => `${t}hand edit\n`);
    assert.match(runScript('scripts/check-architecture.mjs', [], dir).stderr, /stale ARCHITECTURE\.md/);
  });
  withCopy([], ({ dir }) => assert.equal(runScript('scripts/check-architecture.mjs', [], dir).status, 1));
});

test('OSC-144 dependency rules reject bad rules and unknown imports', () => {
  const graph = new Map([['packages/a.mjs', ['left-pad']]]);
  const errors = dependencyErrors(graph, [{ name: 'r', from: { path: '.*' }, to: { path: '^x' } }], { optInImporters: [], offlineRoots: ['packages/none.mjs'] });
  assert.equal(errors.length, 4);
  assert.ok(errors.some(e => e.includes('unknown module left-pad')));
});

test('OSC-144 flowcharts round-trip and render as SVG', () => {
  const chart = { dir: 'LR', nodes: [{ id: 'a', label: 'A & B' }, { id: 'b', label: 'Second' }], groups: [{ id: 'g', label: 'Group', nodes: [{ id: 'c', label: 'c.mjs' }] }], edges: [{ from: 'a', to: 'b', dashed: false, label: 'go' }, { from: 'b', to: 'g', dashed: true, label: '' }, { from: 'a', to: 'c', dashed: false, label: '' }] };
  const back = parseMermaid(toMermaid(chart));
  assert.deepEqual(back, chart);
  const svg = toSvg(back, { id: 'x', title: 'T', standalone: true });
  assert.match(svg, /A &amp; B/);
  assert.match(svg, /prefers-color-scheme:dark/);
  assert.match(toSvg(back, { id: 'y', title: 'T', dir: 'TB', stack: true }), /H\d+V[\d.]+H/);
  assert.equal(chartText(back)[1], 'Second optionally leads to Group');
  assert.match(figure(back, { id: 'f', title: 'T', caption: 'C' }), /data-zoom="1"/);
  for (const bad of ['graph', 'flowchart TB\n  end', 'flowchart TB\n  subgraph g["G"]', 'flowchart TB\n  a["A"]\n  a["B"]', 'flowchart TB\n  a --> b', 'flowchart TB\n  subgraph g["G"]\n  subgraph h["H"]']) assert.throws(() => parseMermaid(bad));
  assert.equal(diagramFiles(ROOT).length >= 4, true);
  assert.equal(findBrowser({ CHROME_PATH: join(ROOT, 'package.json') }), join(ROOT, 'package.json'));
});
