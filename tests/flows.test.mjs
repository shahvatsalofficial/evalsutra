// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, runScript, withCopy } from './helpers/copy-repo.mjs';
import { checkFlows, cliFacts, cliMentions, limitItems, liveIssues, svgProblems } from '../scripts/check-flows.mjs';
import { FLOW_IDS, siteIndex, loadFlows, flowFigure } from '../scripts/build-flows.mjs';

const PATHS = ['data', 'flows', 'docs/STATUS.md', 'docs/faq.json', 'docs/architecture', 'ROADMAP.md', 'README.md', 'benchmarks/results.json',
  'documents/evalsutra/16-threat-model.md', 'documents/evalsutra/27-flows-and-gaps.md', 'packages/cli/evalsutra.mjs',
  'tests/fixtures/issues-recorded.json', 'suites/demo.json', 'examples', 'fixtures/scan/poisoned-mcp.json', 'fixtures/reports/0.9.1-demo.json', 'fixtures/judge/labels.json'];

const fails = (dir, wants) => {
  const r = runScript('scripts/check-flows.mjs', [], dir);
  assert.equal(r.status, 1, r.stdout);
  for (const w of wants) assert.match(r.stderr, w);
};

test('OSC-1956 website data pack passes on the repository and on a clean copy', () => {
  const r = runScript('scripts/check-flows.mjs');
  assert.equal(r.status, 0, r.stderr);
  withCopy(PATHS, ({ dir }) => {
    assert.deepEqual(checkFlows(dir), []);
    assert.equal(runScript('scripts/build-flows.mjs', ['--check'], dir).status, 0);
  });
  assert.equal(FLOW_IDS.length, 5);
  assert.match(flowFigure(ROOT, 'results'), /<ol><li>/);
  assert.throws(() => flowFigure(ROOT, 'nope'), /unknown flow/);
});

test('OSC-1956 schema faults fail: missing field, duplicate id, missing index path', () => {
  withCopy(PATHS, ({ dir, editJson }) => {
    editJson('data/gaps.json', d => { delete d.gaps[0].why; d.gaps[1].id = d.gaps[0].id; d.gaps[2].planned = 'maybe'; d.gaps[3].issue = 'https://github.com/shahvatsalofficial/evalsutra/issues/99999'; });
    editJson('data/site/index.json', d => { d.faq = 'docs/none.json'; d.compare = 'NOT_AVAILABLE'; d.flows.pop(); });
    editJson('data/scenarios.json', d => { d.scenarios = d.scenarios.slice(0, 2); delete d.scenarios[0].exitCode; });
    fails(dir, [/missing why/, /duplicate id/, /planned must be yes or no/, /not a recorded issue/, /faq path docs\/none.json does not exist/, /missing flow results/, /need 4 to 6/, /missing exitCode/]);
  });
  withCopy([], ({ dir }) => assert.deepEqual(checkFlows(dir), ['missing packages/cli/evalsutra.mjs']));
  withCopy(['packages/cli/evalsutra.mjs'], ({ dir, edit }) => {
    assert.match(checkFlows(dir).join('\n'), /missing data\/gaps.json/);
    edit('packages/cli/evalsutra.mjs', () => '');
    assert.match(checkFlows(dir)[0], /NOT_RUN/);
  });
});

test('OSC-1956 gap sources must quote the file and cover every limit', () => {
  withCopy(PATHS, ({ dir, edit, editJson }) => {
    editJson('data/gaps.json', d => { d.gaps[0].source.quote = 'Invented sentence.'; d.gaps[1].source.file = 'README.md'; d.gaps[2].source.quote = ''; });
    edit('ROADMAP.md', t => `${t}- A new limit with no entry.\n`);
    fails(dir, [/quoted sentence not found/, /unknown source file/, /missing source quote/, /limit has no gap entry: A new limit/]);
  });
  assert.deepEqual(limitItems('# A\n- x\n## Limitations\n- y\n1. z\n## B\n- w'), ['y', 'z']);
});

test('OSC-1956 flows must exist, be accessible and safe, and match a fresh build', () => {
  const svg = readFileSync(join(ROOT, 'flows/setup.svg'), 'utf8');
  assert.deepEqual(svgProblems(svg), []);
  withCopy(PATHS, ({ dir, edit, editJson, remove }) => {
    edit('flows/setup.svg', t => t.replace(/<title[^>]*>[^<]*<\/title>/, '').replace(/<desc[^>]*>[^<]*<\/desc>/, '').replace('</svg>', '<script>1</script><image href="https://example.com/x.png"/></svg>').replace(/width="\d+"/, 'width="900"'));
    remove('flows/ci-use.svg');
    editJson('data/flows.json', d => { d.flows = d.flows.filter(f => f.id !== 'architecture'); });
    fails(dir, [/missing title/, /missing desc/, /contains script/, /contains external link/, /wider than 360 px/, /missing flows\/ci-use.svg/, /missing flow architecture/]);
  });
  withCopy(PATHS, ({ dir, edit }) => {
    edit('flows/results.svg', t => t.replace('rx="10"', 'rx="11"'));
    fails(dir, [/stale flows\/results.svg/]);
    assert.equal(runScript('scripts/build-flows.mjs', ['--check'], dir).status, 1);
  });
  withCopy(PATHS, ({ dir, edit }) => {
    edit('flows/setup.mmd', () => 'graph XX');
    fails(dir, [/flows\/setup.mmd: flowchart must start/]);
  });
});

test('OSC-1956 commands and exit codes must exist in the CLI and scenarios must pass', () => {
  const cli = cliFacts(ROOT);
  assert.ok(cli.commands.has('verify-report'));
  assert.deepEqual([...cli.codes], [0, 1, 2, 3, 4]);
  assert.deepEqual(cliMentions('evalsutra run exits 2, 3 or 4'), { commands: ['run'], codes: [2, 3, 4] });
  withCopy(PATHS, ({ dir, edit, editJson }) => {
    edit('flows/results.mmd', t => t.replace('Exit code 4', 'Exit code 9').replace('evalsutra doctor', 'evalsutra fly'));
    editJson('data/scenarios.json', d => {
      d.scenarios[0].exitCode = 7;
      d.scenarios[1].command = 'evalsutra nope suites/demo.json';
      d.scenarios[2].exitCode = 0;
      d.scenarios[2].output = 'never printed';
      d.scenarios[3].command = 'evalsutra intel update --network';
      d.scenarios[4].command = 'evalsutra verify-report --in missing.json';
    });
    fails(dir, [/unknown exit code 9/, /unknown command fly/, /exit code 4 is not explained/, /unknown exit code 7/, /unknown command nope/, /exited 2, expected 0/, /output lacks never printed/, /offline and read-only/, /recorded fixture files/]);
  });
});

test('OSC-1956 site index marks absent data and live issue check is report only', () => {
  withCopy(['data/flows.json', 'flows', 'docs/architecture'], ({ dir }) => {
    const idx = siteIndex(dir, loadFlows(dir));
    assert.equal(idx.benchmarks, 'NOT_AVAILABLE');
    assert.equal(idx.compare, 'NOT_AVAILABLE');
  });
  assert.deepEqual(liveIssues(ROOT, () => ({ status: 1 })), ['gap issues: NOT_RUN']);
  const issues = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/issues-recorded.json'), 'utf8')).issues.slice(0, -1);
  const lines = liveIssues(ROOT, () => ({ status: 0, stdout: JSON.stringify(issues) }));
  assert.ok(lines.some(l => l.includes(': OPEN ')));
  assert.ok(lines.some(l => l.includes(': MISSING ')));
});
