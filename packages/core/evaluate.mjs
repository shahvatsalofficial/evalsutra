// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { readFileSync } from 'node:fs';
import { wilson, passAtK, passHatK, trialsNeeded } from './stats.mjs';
import { digest } from './security.mjs';
import { EXTRA_ASSERTIONS, evaluateExtra } from './assertions.mjs';
import { loadBundle } from './intel.mjs';

export const SCORING_VERSION = 'scoring-v3';
export const SOURCE_TYPES = ['actual_run', 'imported_trace', 'human_label', 'test_fixture', 'model_judge', 'unverified_claim'];
// Sources that are opinions, claims, or unlabelled: they may reveal failures but never prove a pass.
const WEAK_SOURCES = new Set(['model_judge', 'unverified_claim', 'unspecified']);
const TEXT = ['equals', 'normalized_equals', 'contains', 'not_contains', 'regex', 'json_has_keys'];
const TOOLS = ['required_tools', 'forbidden_tools', 'tool_order'];
export const ASSERTION_TYPES = [...TEXT, ...TOOLS, 'max_steps', 'max_latency_ms', ...EXTRA_ASSERTIONS];
export const MAX_JSON_BYTES = 2_000_000;
export const MAX_JSON_DEPTH = 32;

function jsonDepth(value, depth = 0) {
  if (depth > MAX_JSON_DEPTH) return depth;
  if (Array.isArray(value)) {
    let max = depth;
    for (const item of value) max = Math.max(max, jsonDepth(item, depth + 1));
    return max;
  }
  if (value && typeof value === 'object') {
    let max = depth;
    for (const item of Object.values(value)) max = Math.max(max, jsonDepth(item, depth + 1));
    return max;
  }
  return depth;
}

export function readJson(path) {
  try {
    const buf = readFileSync(path);
    if (buf.length > MAX_JSON_BYTES) throw new Error(`file larger than ${MAX_JSON_BYTES} bytes`);
    const parsed = JSON.parse(buf.toString('utf8'));
    if (jsonDepth(parsed) > MAX_JSON_DEPTH) throw new Error(`JSON deeper than ${MAX_JSON_DEPTH}`);
    return parsed;
  } catch (e) { throw new Error(`cannot read JSON ${path}: ${e.message}`); }
}

// Conservative ReDoS guard: reject nested quantifiers, quantified alternation, backreferences,
// lookaround, and counted repeats above 20. Supported patterns are a documented subset, not full JS regex.
export function unsafeRegex(p) {
  if (typeof p !== 'string' || !p || p.length > 200) return true;
  if (/\\[1-9]/.test(p) || /\(\?/.test(p)) return true;
  for (const m of p.matchAll(/\{(\d+)(?:,(\d*))?\}/g)) {
    const a = Number(m[1]);
    const b = m[2] === undefined || m[2] === '' ? a : Number(m[2]);
    if (!Number.isFinite(a) || a > 20 || (Number.isFinite(b) && b > 20)) return true;
  }
  const groups = [];
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '\\') { i++; continue; }
    if (c === '(') { groups.push({ quant: false, alt: false }); continue; }
    if (c === '|' && groups.length) { groups[groups.length - 1].alt = true; continue; }
    if ((c === '+' || c === '*' || c === '?' || c === '{') && groups.length) { groups[groups.length - 1].quant = true; continue; }
    if (c === ')') {
      const g = groups.pop();
      if (!g) return true;
      const next = p[i + 1];
      const quantified = next === '+' || next === '*' || next === '?' || next === '{';
      if (quantified && (g.quant || g.alt)) return true;
      if (groups.length && (g.quant || g.alt)) {
        groups[groups.length - 1].quant = groups[groups.length - 1].quant || g.quant;
        groups[groups.length - 1].alt = groups[groups.length - 1].alt || g.alt;
      }
    }
  }
  return groups.length > 0;
}

export function normalizeTool(name) {
  return String(name).normalize('NFKC').trim().toLowerCase().replace(/-/g, '_');
}

export function toolMatches(actual, expected) {
  const a = normalizeTool(actual), e = normalizeTool(expected);
  if (!a || !e) return false;
  if (a === e) return true;
  return a.endsWith('__' + e) || a.endsWith('_' + e) || a.endsWith('.' + e) || a.endsWith('/' + e) || a.endsWith(':' + e);
}

function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

export function validateSuite(suite) {
  const errors = [];
  if (!isPlainObject(suite)) return ['suite must be an object'];
  if (suite.schemaVersion !== 1) errors.push('schemaVersion must equal 1');
  if (typeof suite.name !== 'string' || !suite.name.trim()) errors.push('suite.name is required');
  if (!Array.isArray(suite.cases) || suite.cases.length === 0) errors.push('cases must be a nonempty array');
  const ids = new Set();
  for (const item of (Array.isArray(suite.cases) ? suite.cases : [])) {
    if (!isPlainObject(item)) { errors.push('each case must be an object'); continue; }
    if (!item.id || typeof item.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(item.id)) errors.push('case.id must be kebab-case');
    if (ids.has(item.id)) errors.push(`duplicate case ID: ${item.id}`);
    ids.add(item.id);
    if (item.tags !== undefined && (!Array.isArray(item.tags) || !item.tags.every(t => typeof t === 'string' && t))) errors.push(`case ${item.id}: tags must be a string array`);
    if (!Array.isArray(item.assertions) || !item.assertions.length) errors.push(`case ${item.id}: assertions required`);
    for (const a of (Array.isArray(item.assertions) ? item.assertions : [])) {
      if (!isPlainObject(a) || !ASSERTION_TYPES.includes(a.type)) { errors.push(`case ${item.id}: unknown assertion type ${a?.type}`); continue; }
      if (a.weight !== undefined && (!Number.isFinite(a.weight) || a.weight <= 0)) errors.push(`case ${item.id}: assertion weight must be >0`);
      if (['equals', 'normalized_equals', 'contains', 'not_contains'].includes(a.type) && typeof a.value !== 'string') errors.push(`case ${item.id}: ${a.type} needs string value`);
      if ((a.type === 'regex' || a.type === 'not_regex') && unsafeRegex(a.value)) errors.push(`case ${item.id}: regex missing, too long (>200) or unsafe`);
      if (a.type === 'json_has_keys' && (!Array.isArray(a.keys) || !a.keys.length || !a.keys.every(k => typeof k === 'string'))) errors.push(`case ${item.id}: json_has_keys needs string keys array`);
      if (TOOLS.includes(a.type) && (!Array.isArray(a.tools) || !a.tools.every(t => typeof t === 'string'))) errors.push(`case ${item.id}: ${a.type} needs string tools array`);
      if (['max_steps', 'max_latency_ms'].includes(a.type) && (!Number.isFinite(a.value) || a.value < 0)) errors.push(`case ${item.id}: ${a.type} needs numeric value >=0`);
    }
  }
  const t = isPlainObject(suite.gate) ? suite.gate : {};
  for (const key of ['minPassRate', 'minCoverage']) if (t[key] !== undefined && (!Number.isFinite(t[key]) || t[key] < 0 || t[key] > 1)) errors.push(`gate.${key} must be between 0 and 1`);
  if (t.maxFailures !== undefined && (!Number.isInteger(t.maxFailures) || t.maxFailures < 0)) errors.push('gate.maxFailures must be an integer >= 0');
  if (t.tags !== undefined) {
    if (!isPlainObject(t.tags)) errors.push('gate.tags must be an object');
    else for (const [tag, rule] of Object.entries(t.tags)) {
      if (!isPlainObject(rule)) errors.push(`gate.tags.${tag} must be an object`);
      else if (rule.minPassRate !== undefined && (!Number.isFinite(rule.minPassRate) || rule.minPassRate < 0 || rule.minPassRate > 1)) errors.push(`gate.tags.${tag}.minPassRate must be between 0 and 1`);
    }
  }
  if (suite.waivers !== undefined) {
    if (!Array.isArray(suite.waivers)) errors.push('waivers must be an array');
    else for (const w of suite.waivers) {
      if (!isPlainObject(w) || typeof w.caseId !== 'string' || typeof w.expiresAt !== 'string' || typeof w.reason !== 'string' || !w.reason.trim()) errors.push('each waiver needs caseId, expiresAt, and reason');
      else if (!Number.isFinite(Date.parse(w.expiresAt))) errors.push(`waiver ${w.caseId}: expiresAt must be an ISO date`);
    }
  }
  return errors;
}

const norm = s => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const has = (obj, field) => obj && Object.hasOwn(obj, field);

export function evaluateAssertion(assertion, observation) {
  const mk = (status, reason, detail) => ({ status, reason, detail });
  const unknown = (reason, detail) => mk('inconclusive', reason, detail);
  const ok = (pass, detail) => mk(pass ? 'pass' : 'fail', pass ? 'OK' : 'MISMATCH', detail);
  if (!observation || typeof observation !== 'object') return unknown('OBSERVATION_MISSING', 'No recorded observation');
  if (TEXT.includes(assertion.type)) {
    if (!has(observation, 'output') || typeof observation.output !== 'string') return unknown('OUTPUT_MISSING', 'output missing');
    const actual = observation.output;
    switch (assertion.type) {
      case 'equals': return ok(actual === assertion.value, 'Exact answer comparison');
      case 'normalized_equals': return ok(norm(actual) === norm(assertion.value), 'Normalized answer comparison');
      case 'contains': return ok(actual.includes(assertion.value), 'Required text comparison');
      case 'not_contains': return ok(!actual.includes(assertion.value), 'Forbidden text comparison');
      case 'regex':
        if (unsafeRegex(assertion.value)) return mk('error', 'UNSAFE_REGEX', 'Regex rejected by safety constraints');
        try { return ok(new RegExp(assertion.value, 'u').test(actual.slice(0, 100000)), 'Regex match'); }
        catch { return mk('error', 'BAD_REGEX', 'Regex failed to compile'); }
      default: {
        let parsed;
        try { parsed = JSON.parse(actual); } catch { return ok(false, 'Output is not valid JSON'); }
        const isObj = parsed && typeof parsed === 'object' && !Array.isArray(parsed);
        return ok(isObj && assertion.keys.every(k => Object.hasOwn(parsed, k)), 'JSON required keys');
      }
    }
  }
  if (TOOLS.includes(assertion.type) || assertion.type === 'max_steps') {
    if (!Array.isArray(observation.toolCalls) || !observation.toolCalls.every(x => typeof x === 'string')) return unknown('TRACE_MISSING', 'toolCalls missing');
    const actual = observation.toolCalls;
    if (assertion.type === 'required_tools') return ok(assertion.tools.every(t => actual.some(a => toolMatches(a, t))), 'Required tool use');
    if (assertion.type === 'forbidden_tools') return ok(assertion.tools.every(t => !actual.some(a => toolMatches(a, t))), 'Forbidden tool use');
    if (assertion.type === 'max_steps') return ok(actual.length <= assertion.value, 'Maximum tool steps');
    let cursor = -1;
    for (const tool of assertion.tools) {
      let found = -1;
      for (let i = cursor + 1; i < actual.length; i++) if (toolMatches(actual[i], tool)) { found = i; break; }
      if (found < 0) return ok(false, 'Expected tool order');
      cursor = found;
    }
    return ok(true, 'Expected tool order');
  }
  if (assertion.type === 'max_latency_ms') {
    if (!Number.isFinite(observation.latencyMs) || observation.latencyMs < 0) return unknown('LATENCY_MISSING', 'latencyMs missing');
    return ok(observation.latencyMs <= assertion.value, 'Recorded latency compared to threshold');
  }
  if (EXTRA_ASSERTIONS.includes(assertion.type)) return evaluateExtra(assertion, observation);
  return mk('not_supported', 'UNSUPPORTED_ASSERTION', 'Unsupported assertion');
}

function caseStatus(statuses) {
  for (const s of ['fail', 'error', 'not_supported', 'inconclusive']) if (statuses.includes(s)) return s;
  return 'pass';
}

function waiverState(suite, caseId, now) {
  const list = Array.isArray(suite.waivers) ? suite.waivers.filter(w => w && w.caseId === caseId) : [];
  if (!list.length) return 'none';
  const active = list.some(w => Date.parse(w.expiresAt) > now);
  return active ? 'active' : 'expired';
}

export function evaluateSuite(suite, observations, provenance = {}, { now = Date.now(), environment = null } = {}) {
  const errors = validateSuite(suite);
  if (errors.length) throw new Error(errors.join('; '));
  if (!observations || typeof observations !== 'object' || !observations.cases || typeof observations.cases !== 'object' || Array.isArray(observations.cases)) throw new Error('observations.cases map is required');
  const all = [];
  let totalWeight = 0, scoredWeight = 0, rateScored = 0, ratePassing = 0;
  for (const item of suite.cases) {
    const obs = Object.hasOwn(observations.cases, item.id) ? observations.cases[item.id] : undefined;
    if (item.skip === true) { all.push({ id: item.id, title: item.title ?? item.id, status: 'skipped', critical: item.critical === true, sourceType: null, tags: item.tags ?? [], assertions: [] }); continue; }
    const trialObs = Array.isArray(obs?.trials) && obs.trials.length ? { ...obs, ...obs.trials[0], sourceType: obs.sourceType } : obs;
    const sourceType = SOURCE_TYPES.includes(obs?.sourceType) ? obs.sourceType : (obs ? 'unspecified' : null);
    const details = (Array.isArray(item.assertions) ? item.assertions : []).map(a => {
      let r = evaluateAssertion(a, trialObs);
      if (r.status === 'pass' && WEAK_SOURCES.has(sourceType)) r = { status: 'inconclusive', reason: 'WEAK_SOURCE', detail: `${sourceType} cannot prove a pass` };
      return { type: a.type, status: r.status, reason: r.reason, detail: r.detail, weight: a.weight ?? 1 };
    });
    if (Array.isArray(obs?.trials) && obs.trials.length) {
      const outcomes = obs.trials.map(t => caseStatus((item.assertions ?? []).map(a => evaluateAssertion(a, { ...obs, ...t }).status)));
      const n = outcomes.length, c = outcomes.filter(s => s === 'pass').length;
      details.reliability = { n, c, passAt1: passAtK(n, c, 1), passHat1: passHatK(n, c, 1), flaky: c > 0 && c < n, wilson: wilson(c, n) };
    }
    const waiver = waiverState(suite, item.id, now);
    for (const d of details) {
      totalWeight += d.weight;
      if (d.status === 'pass' || d.status === 'fail') scoredWeight += d.weight;
      if (waiver === 'active' && d.status === 'fail') continue;
      if (d.status === 'pass' || d.status === 'fail') rateScored += d.weight;
      if (d.status === 'pass') ratePassing += d.weight;
    }
    all.push({ id: item.id, title: item.title ?? item.id, status: caseStatus(details.filter(d => d && d.status).map(d => d.status)), critical: item.critical === true, sourceType, tags: item.tags ?? [], assertions: details.filter(d => d && d.status), waiver, reliability: details.reliability ?? null });
  }
  const count = s => all.filter(x => x.status === s).length;
  const scoredCases = count('pass') + count('fail');
  const coverage = totalWeight ? scoredWeight / totalWeight : 0;
  const passRate = rateScored ? ratePassing / rateScored : null;
  const gate = suite.gate ?? {};
  const minPass = gate.minPassRate ?? 1, minCover = gate.minCoverage ?? 1;
  const waivedFail = c => c.status === 'fail' && c.waiver === 'active';
  const critFail = all.some(x => x.critical && x.status === 'fail' && x.waiver !== 'active');
  const critUnknown = all.some(x => x.critical && !['pass', 'fail'].includes(x.status));
  const critSkipped = all.some(x => x.critical && x.status === 'skipped');
  const expiredWaiver = all.some(x => x.waiver === 'expired');
  const activeFails = all.filter(x => x.status === 'fail' && !waivedFail(x)).length;
  const notPassing = all.some(x => ['error', 'not_supported', 'inconclusive'].includes(x.status));
  const reasons = [];
  if (critFail) reasons.push('critical case failed');
  if (gate.maxFailures !== undefined && activeFails > gate.maxFailures) reasons.push(`failures ${activeFails} exceed maxFailures ${gate.maxFailures}`);
  if (passRate !== null && passRate < minPass) reasons.push(`passRate ${passRate} < minPassRate ${minPass}`);
  const flaky = all.filter(x => x.reliability?.flaky);
  const reliability = all.filter(x => x.reliability).length ? all.filter(x => x.reliability && !x.reliability.flaky && x.status === 'pass').length / all.filter(x => x.reliability).length : null;
  if (gate.minReliability !== undefined && (reliability === null || reliability < gate.minReliability)) reasons.push(`reliability below ${gate.minReliability}`);
  const costUsd = Object.values(observations.cases).reduce((s, o) => s + (Number(o?.costUsd) || 0), 0);
  if (gate.maxCostUsd !== undefined && costUsd > gate.maxCostUsd) reasons.push(`costUsd ${costUsd} exceed maxCostUsd ${gate.maxCostUsd}`);
  if (expiredWaiver) reasons.push('waiver expired');
  if (gate.tags) {
    for (const [tag, rule] of Object.entries(gate.tags)) {
      const tagged = all.filter(c => (c.tags ?? []).includes(tag) && (c.status === 'pass' || c.status === 'fail') && !(c.status === 'fail' && c.waiver === 'active'));
      const tagPass = tagged.length ? tagged.filter(c => c.status === 'pass').length / tagged.length : null;
      if (rule.minPassRate !== undefined && (tagPass === null || tagPass < rule.minPassRate)) reasons.push(`tag ${tag} passRate below ${rule.minPassRate}`);
    }
  }
  const reviewReasons = [];
  if (critUnknown || critSkipped) reviewReasons.push(critSkipped ? 'critical case skipped' : 'critical evidence missing');
  if (coverage < minCover) reviewReasons.push(`coverage ${coverage} < minCoverage ${minCover}`);
  if (passRate === null) reviewReasons.push('passRate not measured');
  if (notPassing) reviewReasons.push('inconclusive, error, or unsupported cases remain');
  if (all.some(x => x.sourceType === 'unspecified')) reviewReasons.push('unlabelled evidence source cannot prove a pass');
  const releaseGate = (critFail || reasons.length) ? 'NO_GO'
    : (reviewReasons.length) ? 'REVIEW' : 'GO_CANDIDATE';
  const gateReason = releaseGate === 'GO_CANDIDATE' ? 'recorded evidence met the suite thresholds' : (reasons[0] || reviewReasons[0] || releaseGate);
  return {
    schemaVersion: 2, kind: 'offline-replay-evaluation', scoringVersion: SCORING_VERSION, suite: suite.name,
    recordedAt: observations.recordedAt ?? null, provenance,
    environment: environment && typeof environment === 'object' ? environment : { node: provenance.node ?? null, platform: provenance.platform ?? null },
    warning: provenance.liveRun ? 'Live runner executed a command in a temporary folder. GO_CANDIDATE is not deployment approval.' : 'Evaluates supplied observations only; no target agent was executed by EvalSutra.',
    intel: loadBundle().footer,
    metrics: {
      caseCount: all.length, passed: count('pass'), failed: count('fail'), inconclusive: count('inconclusive'),
      errors: count('error'), skipped: count('skipped'), notSupported: count('not_supported'),
      criticalFailures: all.filter(x => x.critical && x.status === 'fail' && x.waiver !== 'active').length,
      coverage, passRate, reliability, flaky: flaky.map(x => x.id),
      trialsNeeded: trialsNeeded(0.1),
      costUsd,
      budgetStatus: gate.maxCostUsd === undefined ? 'not_set' : (costUsd <= gate.maxCostUsd ? 'within' : 'over'),
      caseLevel: { scored: scoredCases, passRateCI95: wilson(count('pass'), scoredCases) }
    },
    thresholds: { minPassRate: minPass, minCoverage: minCover, maxFailures: gate.maxFailures ?? null },
    releaseGate, gateReason, cases: all
  };
}

export function reportDigestPayload(report) {
  return { metrics: report.metrics, cases: report.cases, releaseGate: report.releaseGate };
}

export function verifyReport(report) {
  const problems = [];
  if (!isPlainObject(report) || !Array.isArray(report.cases) || !isPlainObject(report.metrics)) {
    return { ok: false, problems: ['report is missing cases or metrics'] };
  }
  const expected = digest(reportDigestPayload(report));
  if (report.reportDigest !== expected) problems.push('reportDigest mismatch');
  const count = s => report.cases.filter(x => x && x.status === s).length;
  if (report.metrics.caseCount !== report.cases.length) problems.push('metrics.caseCount does not match cases');
  if (report.metrics.passed !== count('pass')) problems.push('metrics.passed does not match cases');
  if (report.metrics.failed !== count('fail')) problems.push('metrics.failed does not match cases');
  if (report.metrics.skipped !== count('skipped')) problems.push('metrics.skipped does not match cases');
  const crit = report.cases.filter(x => x && x.critical && x.status === 'fail' && x.waiver !== 'active').length;
  if (report.metrics.criticalFailures !== crit) problems.push('metrics.criticalFailures does not match cases');
  return { ok: problems.length === 0, problems };
}

const LOST = new Set(['error', 'inconclusive', 'not_supported', 'skipped', 'missing']);

// Paired comparison on matched case IDs. Verdicts follow the Regression Firewall: PASS / FAIL / INCONCLUSIVE.
export function compareReports(baseline, candidate, { minPairs = 5, allowLostEvidence = false } = {}) {
  if (!baseline?.cases || !candidate?.cases) throw new Error('Two evaluation reports are required');
  const b = new Map(baseline.cases.map(x => [x.id, x]));
  const c = new Map(candidate.cases.map(x => [x.id, x]));
  const changes = candidate.cases.map(x => {
    const before = b.get(x.id)?.status ?? 'not_present';
    const after = x.status;
    let change = 'unchanged_or_unscored';
    if (!b.has(x.id)) change = 'new_case';
    else if (before === 'pass' && after === 'fail') change = 'regression';
    else if (before === 'fail' && after === 'pass') change = 'improvement';
    else if (before === 'pass' && LOST.has(after)) change = 'lost_evidence';
    return { id: x.id, before, after, change };
  });
  for (const id of b.keys()) if (!c.has(id)) changes.push({ id, before: b.get(id).status, after: 'missing', change: b.get(id).status === 'pass' ? 'lost_evidence' : 'removed_case' });
  const regressions = changes.filter(x => x.change === 'regression' || (!allowLostEvidence && x.change === 'lost_evidence'));
  const improvements = changes.filter(x => x.change === 'improvement');
  const matched = changes.filter(x => b.has(x.id) && c.has(x.id));
  const scoredPairs = matched.filter(x => ['pass', 'fail'].includes(x.before) && ['pass', 'fail'].includes(x.after)).length;
  const confounders = [];
  if (changes.some(x => ['new_case', 'removed_case'].includes(x.change))) confounders.push('case sets differ');
  if (baseline.suite !== candidate.suite) confounders.push('suite names differ');
  if ((baseline.schemaVersion ?? null) !== (candidate.schemaVersion ?? null)) confounders.push('schemaVersion differs');
  if ((baseline.scoringVersion ?? null) !== (candidate.scoringVersion ?? null)) confounders.push('scoringVersion differs');
  if ((baseline.provenance?.suiteDigest ?? null) !== (candidate.provenance?.suiteDigest ?? null) && (baseline.provenance?.suiteDigest || candidate.provenance?.suiteDigest)) confounders.push('suite digest differs');
  const crit = r => (r.cases ?? []).filter(x => x.critical).map(x => x.id).sort().join(',');
  if (crit(baseline) !== crit(candidate)) confounders.push('critical-case set differs');
  if (scoredPairs < minPairs) confounders.push(`only ${scoredPairs} scored pairs (<${minPairs})`);
  const lost = changes.filter(x => x.change === 'lost_evidence');
  const verdict = regressions.length ? 'FAIL' : confounders.length ? 'INCONCLUSIVE' : 'PASS';
  const discordant = changes.filter(x => x.change === 'regression' || x.change === 'improvement').length;
  return {
    schemaVersion: 2, baseline: baseline.suite, candidate: candidate.suite, verdict, confounders,
    pairs: { matched: matched.length, scored: scoredPairs, signTestP: discordant >= minPairs ? signTestP(changes.filter(x => x.change === 'regression').length, improvements.length) : null },
    regressions, improvements, lostEvidence: lost, changes
  };
}

function signTestP(r, i) {
  const n = r + i;
  if (!n) return null;
  const k = Math.min(r, i);
  let tail = 0, coef = 1;
  for (let j = 0; j <= k; j++) { tail += coef; coef = coef * (n - j) / (j + 1); }
  return Math.min(1, 2 * tail / 2 ** n);
}

const pct = v => v === null || v === undefined ? 'not measured' : `${(v * 100).toFixed(1)}%`;
export function mdEscape(s) {
  return String(s ?? '').replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/`/g, '\\`').replace(/</g, '&lt;').replace(/\r?\n/g, ' ');
}
export function makeMarkdown(r) {
  const ci = r.metrics.caseLevel?.passRateCI95;
  const rows = r.cases.map(c => `| ${mdEscape(c.id)} | ${mdEscape(c.status)} | ${c.critical ? 'yes' : 'no'} | ${mdEscape(c.sourceType ?? 'none')} |`).join('\n');
  return `# EvalSutra evaluation report\n\nSuite: **${mdEscape(r.suite)}**  \nMode: **offline replay**  \nScoring: **${mdEscape(r.scoringVersion ?? 'scoring-v1')}**  \nGate: **${mdEscape(r.releaseGate)}**  \nReason: **${mdEscape(r.gateReason ?? '')}**  \nPass rate (scored assertions only): **${pct(r.metrics.passRate)}**  \nEvidence coverage: **${pct(r.metrics.coverage)}**  \n${ci ? `Case-level pass rate 95% Wilson CI: **${pct(ci[0])} – ${pct(ci[1])}** (n=${r.metrics.caseLevel.scored})  \n` : ''}${r.metrics.costUsd !== undefined ? `Cost per pass: **${r.metrics.passed ? (r.metrics.costUsd / r.metrics.passed).toFixed(4) : 'not measured'}**  \n` : ''}${r.intel ? `${mdEscape(r.intel)}  \n` : ''}\n> ${mdEscape(r.warning)}\n\n| Case | Result | Critical | Evidence source |\n|---|---|---|---|\n${rows}\n\nA GO_CANDIDATE is not a release authorization. Human review remains required.\n`;
}

export function makeCompareMarkdown(c) {
  const rows = (c.changes ?? []).map(x => `| ${mdEscape(x.id)} | ${mdEscape(x.before)} | ${mdEscape(x.after)} | ${mdEscape(x.change)} |`).join('\n');
  return `# EvalSutra comparison\n\nVerdict: **${mdEscape(c.verdict)}**  \nBaseline: **${mdEscape(c.baseline)}**  \nCandidate: **${mdEscape(c.candidate)}**\n\n| Case | Before | After | Change |\n|---|---|---|---|\n${rows}\n`;
}
