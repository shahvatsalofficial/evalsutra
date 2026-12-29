// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compareFloors, raiseFloor, recordResult, glanceLine, main } from '../scripts/check-scorecard.mjs';
import { scorecardOutputs } from '../scripts/refresh-data.mjs';

const base = { readAt: '2026-12-29T16:09:18Z', commit: 'a'.repeat(40), score: 7.3, target: 8, checks: { License: 10, 'Signed-Releases': 4 } };
const result = (score, signed, extra = []) => ({
  date: '2027-01-05T05:00:00Z',
  repo: { name: 'github.com/shahvatsalofficial/evalsutra', commit: 'b'.repeat(40) },
  score,
  checks: [{ name: 'License', score: 10 }, { name: 'Signed-Releases', score: signed }, ...extra]
});

test('OSC-2005 a Scorecard floor may stay or rise but never drop', async () => {
  assert.deepEqual(compareFloors(base, base), []);
  assert.deepEqual(compareFloors(base, { ...base, score: 7.5 }), []);
  assert.match(compareFloors(base, { ...base, score: 7.2 })[0], /LOWERED: aggregate/);
  assert.match(compareFloors(base, { ...base, target: 7 })[0], /LOWERED: target/);
  assert.match(compareFloors(base, { ...base, checks: { License: 10 } })[0], /Signed-Releases floor was removed/);
  assert.match(compareFloors(base, { ...base, checks: { License: 9, 'Signed-Releases': 4 } })[0], /License floor 9/);
  assert.match(compareFloors({}, base)[0], /NOT_RUN/);
  assert.match(compareFloors(base, { score: 7, checks: [] })[0], /NOT_RUN/);
  const lines = [];
  const io = { log: l => lines.push(l) };
  assert.equal(await main(['--base'], io), 1);
  const dir = mkdtempSync(join(tmpdir(), 'es-floor-'));
  try {
    const low = join(dir, 'low.json'), high = join(dir, 'high.json');
    writeFileSync(low, JSON.stringify({ score: 0, checks: {} }));
    writeFileSync(high, JSON.stringify({ score: 10, checks: {} }));
    assert.equal(await main(['--base', low], io), 0);
    assert.equal(await main(['--base', high], io), 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('OSC-2005 a better public score raises the floor and the glance page', () => {
  assert.equal(raiseFloor(base, result(7.3, 4)), null);
  assert.equal(raiseFloor(base, result(7.0, 4)), null);
  assert.equal(raiseFloor(base, result(11, 4)), null);
  assert.equal(raiseFloor(base, result(7.3, 4, [{ name: 'bad name', score: 5 }, { name: 'Unknown', score: -1 }])), null);
  const up = raiseFloor(base, result(7.6, 6, [{ name: 'Fuzzing', score: 10 }]));
  assert.equal(up.score, 7.6);
  assert.deepEqual(up.checks, { Fuzzing: 10, License: 10, 'Signed-Releases': 6 });
  assert.equal(up.commit, 'b'.repeat(40));
  const odd = raiseFloor(base, { ...result(7.4, 4), date: 'soon', repo: {} });
  assert.equal(odd.readAt, base.readAt);
  assert.equal(odd.commit, base.commit);
  assert.equal(recordResult({ score: 1, checks: [] }).repo.commit, undefined);
  assert.equal(glanceLine({ ...base, score: 8 }), 'Public Scorecard 8.0, read 2026-12-29; CI holds it as the floor');

  const page = `| OpenSSF Scorecard | ${glanceLine(base)} | link |`;
  assert.deepEqual(scorecardOutputs(base, page, result(7.3, 4)), {});
  assert.throws(() => scorecardOutputs(base, page, result(7.0, 4)), /DROP/);
  assert.throws(() => scorecardOutputs(base, 'nothing', result(7.6, 6)), /no Scorecard line/);
  const out = scorecardOutputs(base, page, result(7.6, 6));
  assert.equal(JSON.parse(out['.github/scorecard-floor.json']).score, 7.6);
  assert.equal(JSON.parse(out['tests/fixtures/scorecard-recorded.json']).score, 7.6);
  assert.match(out['documents/evalsutra/19-security-glance.md'], /Public Scorecard 7\.6, read 2027-01-05/);
});
