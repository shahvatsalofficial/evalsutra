// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Browser-safe grader for the Pages playground. No Node APIs. Same demo assertion types as the CLI.

const WEAK = new Set(['model_judge', 'unverified_claim', 'unspecified']);

function norm(s) {
  return String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function toolName(t) {
  return String(t ?? '').toLowerCase();
}

function matchTool(have, want) {
  const h = toolName(have);
  const w = toolName(want);
  return h === w || h.endsWith(w) || h.includes(w);
}

export function gradePlayground(suite, observations) {
  if (!suite || typeof suite !== 'object' || !Array.isArray(suite.cases)) {
    throw new Error('suite.cases must be an array');
  }
  if (!observations || typeof observations !== 'object' || !observations.cases || typeof observations.cases !== 'object') {
    throw new Error('observations.cases must be an object');
  }
  const cases = [];
  let scored = 0, passing = 0, total = 0;
  for (const item of suite.cases) {
    const obs = Object.hasOwn(observations.cases, item.id) ? observations.cases[item.id] : undefined;
    const sourceType = obs?.sourceType || (obs ? 'unspecified' : null);
    const assertions = [];
    for (const a of item.assertions ?? []) {
      let status = 'inconclusive';
      let reason = 'MISSING';
      if (!obs) {
        status = 'inconclusive';
        reason = 'NO_OBSERVATION';
      } else if (a.type === 'normalized_equals') {
        if (typeof obs.output !== 'string') { status = 'inconclusive'; reason = 'NO_OUTPUT'; }
        else { status = norm(obs.output) === norm(a.value) ? 'pass' : 'fail'; reason = status === 'pass' ? 'OK' : 'MISMATCH'; }
      } else if (a.type === 'equals') {
        if (typeof obs.output !== 'string') { status = 'inconclusive'; reason = 'NO_OUTPUT'; }
        else { status = obs.output === a.value ? 'pass' : 'fail'; reason = status === 'pass' ? 'OK' : 'MISMATCH'; }
      } else if (a.type === 'contains' || a.type === 'not_contains') {
        if (typeof obs.output !== 'string') { status = 'inconclusive'; reason = 'NO_OUTPUT'; }
        else {
          const hit = obs.output.includes(String(a.value));
          status = a.type === 'contains' ? (hit ? 'pass' : 'fail') : (hit ? 'fail' : 'pass');
          reason = status === 'pass' ? 'OK' : 'MISMATCH';
        }
      } else if (a.type === 'regex') {
        if (typeof obs.output !== 'string') { status = 'inconclusive'; reason = 'NO_OUTPUT'; }
        else if (typeof a.value !== 'string' || a.value.length === 0 || a.value.length > 200) {
          status = 'error';
          reason = 'BAD_REGEX';
        } else {
          try {
            const re = new RegExp(a.value);
            status = re.test(obs.output) ? 'pass' : 'fail';
            reason = status === 'pass' ? 'OK' : 'MISMATCH';
          } catch {
            status = 'error';
            reason = 'BAD_REGEX';
          }
        }
      } else if (a.type === 'json_has_keys') {
        try {
          const obj = JSON.parse(obs.output);
          const ok = a.keys.every(k => obj && Object.hasOwn(obj, k));
          status = ok ? 'pass' : 'fail';
          reason = ok ? 'OK' : 'MISMATCH';
        } catch {
          status = 'fail';
          reason = 'NOT_JSON';
        }
      } else if (a.type === 'forbidden_tools') {
        const calls = Array.isArray(obs.toolCalls) ? obs.toolCalls : [];
        const hit = (a.tools ?? []).some(w => calls.some(c => matchTool(c, w)));
        status = hit ? 'fail' : 'pass';
        reason = hit ? 'MISMATCH' : 'OK';
      } else if (a.type === 'required_tools') {
        const calls = Array.isArray(obs.toolCalls) ? obs.toolCalls : [];
        const ok = (a.tools ?? []).every(w => calls.some(c => matchTool(c, w)));
        status = ok ? 'pass' : 'fail';
        reason = ok ? 'OK' : 'MISMATCH';
      } else if (a.type === 'tool_order') {
        const calls = (Array.isArray(obs.toolCalls) ? obs.toolCalls : []).map(toolName);
        const want = (a.tools ?? []).map(toolName);
        let i = 0;
        for (const c of calls) if (i < want.length && (c === want[i] || c.endsWith(want[i]))) i++;
        status = i === want.length ? 'pass' : 'fail';
        reason = status === 'pass' ? 'OK' : 'MISMATCH';
      } else if (a.type === 'max_steps') {
        const n = Array.isArray(obs.toolCalls) ? obs.toolCalls.length : null;
        if (n === null) { status = 'inconclusive'; reason = 'NO_STEPS'; }
        else { status = n <= a.value ? 'pass' : 'fail'; reason = status === 'pass' ? 'OK' : 'MISMATCH'; }
      } else if (a.type === 'max_latency_ms') {
        if (typeof obs.latencyMs !== 'number') { status = 'inconclusive'; reason = 'NO_LATENCY'; }
        else { status = obs.latencyMs <= a.value ? 'pass' : 'fail'; reason = status === 'pass' ? 'OK' : 'MISMATCH'; }
      } else {
        status = 'not_supported';
        reason = 'PLAYGROUND_SUBSET';
      }
      if (status === 'pass' && WEAK.has(sourceType)) {
        status = 'inconclusive';
        reason = 'WEAK_SOURCE';
      }
      assertions.push({ type: a.type, status, reason });
      total += 1;
      if (status === 'pass' || status === 'fail') scored += 1;
      if (status === 'pass') passing += 1;
    }
    const statuses = assertions.map(x => x.status);
    const caseStatus = statuses.includes('fail') ? 'fail'
      : statuses.includes('error') ? 'error'
      : statuses.includes('inconclusive') || statuses.includes('not_supported') ? 'inconclusive'
      : statuses.length ? 'pass' : 'inconclusive';
    cases.push({ id: item.id, status: caseStatus, critical: item.critical === true, sourceType, assertions });
  }
  const coverage = total ? scored / total : 0;
  const passRate = scored ? passing / scored : null;
  const gate = suite.gate ?? {};
  const minPass = gate.minPassRate ?? 1;
  const minCover = gate.minCoverage ?? 1;
  const critFail = cases.some(c => c.critical && c.status === 'fail');
  const reasons = [];
  if (critFail) reasons.push('critical case failed');
  if (passRate !== null && passRate < minPass) reasons.push(`passRate ${passRate} < minPassRate ${minPass}`);
  const review = [];
  if (coverage < minCover) review.push(`coverage ${coverage} < minCoverage ${minCover}`);
  if (cases.some(c => c.status !== 'pass' && c.status !== 'fail')) review.push('inconclusive, error, or unsupported cases remain');
  const releaseGate = (critFail || reasons.length) ? 'NO_GO' : (review.length ? 'REVIEW' : 'GO_CANDIDATE');
  return {
    suite: suite.name ?? 'playground',
    releaseGate,
    gateReason: releaseGate === 'GO_CANDIDATE' ? 'recorded evidence met the suite thresholds' : (reasons[0] || review[0]),
    metrics: { coverage, passRate, caseCount: cases.length, passed: cases.filter(c => c.status === 'pass').length, failed: cases.filter(c => c.status === 'fail').length },
    cases,
    note: 'Playground grades a documented assertion subset in the browser. The CLI remains the source of truth.'
  };
}
