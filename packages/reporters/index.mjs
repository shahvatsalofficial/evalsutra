// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { esc, badge, page } from './theme.mjs';

const pct = v => v === null || v === undefined ? 'not measured' : `${(v * 100).toFixed(1)}%`;

export function xmlSafe(s) {
  return String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

export function toHtml(r) {
  const m = r.metrics, ci = m.caseLevel?.passRateCI95;
  const stats = [
    [pct(m.passRate), 'pass rate (scored assertions only)'], [pct(m.coverage), 'evidence coverage'],
    [`${m.passed}/${m.caseCount}`, 'cases passed'], [String(m.failed), 'failed'], [String(m.inconclusive + m.errors + m.notSupported), 'inconclusive / error'], [String(m.criticalFailures ?? 0), 'critical failures']
  ].map(([v, l]) => `<div class="card"><div class="stat">${esc(v)}<small>${esc(l)}</small></div></div>`).join('');
  const rows = r.cases.map(c => `<tr><th scope="row">${esc(c.id)}</th><td>${badge(c.status)}</td><td>${c.critical ? 'yes' : 'no'}</td><td>${esc(c.sourceType ?? 'none')}</td><td>${c.assertions.map(a => `${esc(a.type)}: ${esc(a.status)}${a.reason && a.reason !== 'OK' ? ` (${esc(a.reason)})` : ''}`).join('<br>')}</td></tr>`).join('');
  const next = r.releaseGate === 'NO_GO' ? 'Do not ship. Fix the failing case and run again.' : r.releaseGate === 'REVIEW' ? 'Collect the missing evidence named in the reason, then run again.' : 'Recorded evidence met the thresholds. A person still decides. GO_CANDIDATE is not deployment approval.';
  const body = `<section class="hero"><p class="tag">Evaluation report</p><h1>${esc(r.suite)}</h1><p>Release gate: ${badge(r.releaseGate)}</p><p>${esc(r.gateReason ?? '')}</p><p><strong>What to do next:</strong> ${esc(next)}</p><p>${esc(r.warning)}</p></section>
<div class="grid">${stats}</div>
${ci ? `<p>Case-level pass rate 95% Wilson interval: <strong>${pct(ci[0])} – ${pct(ci[1])}</strong> (n=${m.caseLevel.scored}).</p>` : '<p>No scored cases: no interval can be computed.</p>'}
<h2>Cases</h2><div class="tablewrap"><table><caption>Status is shown as text and symbol.</caption><thead><tr><th>Case</th><th>Status</th><th>Critical</th><th>Evidence source</th><th>Assertions</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2>Provenance</h2><div class="tablewrap"><table><tbody>${Object.entries(r.provenance ?? {}).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td><code>${esc(v)}</code></td></tr>`).join('')}<tr><th scope="row">scoring</th><td><code>${esc(r.scoringVersion ?? 'scoring-v1')}</code></td></tr><tr><th scope="row">reportDigest</th><td><code>${esc(r.reportDigest ?? 'n/a')}</code></td></tr></tbody></table></div>
<blockquote>GO_CANDIDATE is a recommendation on recorded evidence. It is not deployment approval. Human review remains required.</blockquote>`;
  return page({ title: `EvalSutra report: ${r.suite}`, description: `Offline evaluation report for ${r.suite}`, body });
}

export function toCompareHtml(c) {
  const rows = (c.changes ?? []).map(x => `<tr><th scope="row">${esc(x.id)}</th><td>${esc(x.before)}</td><td>${esc(x.after)}</td><td>${esc(x.change)}</td></tr>`).join('');
  const body = `<section class="hero"><p class="tag">Comparison</p><h1>${esc(c.verdict)}</h1><p>${esc(c.baseline)} vs ${esc(c.candidate)}</p></section>
<div class="tablewrap"><table><thead><tr><th>Case</th><th>Before</th><th>After</th><th>Change</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  return page({ title: `EvalSutra compare: ${c.verdict}`, description: 'Paired comparison of two EvalSutra reports', body });
}

function junitCase(r, c) {
  const reasons = (c.assertions ?? []).filter(a => a.status !== 'pass').map(a => `${a.type}: ${a.reason || a.status}${a.detail ? ` (${a.detail})` : ''}`).join('; ') || c.status;
  const safe = esc(xmlSafe(reasons));
  let inner = '';
  if (c.status === 'fail') inner = `<failure message="${safe}">${safe}</failure>`;
  else if (c.status === 'pass') inner = '';
  else if (c.status === 'skipped') inner = '<skipped/>';
  else inner = `<error message="${esc(xmlSafe(c.status))}">${safe}</error>`;
  const props = `<properties><property name="critical" value="${c.critical ? 'true' : 'false'}"/><property name="sourceType" value="${esc(xmlSafe(c.sourceType ?? 'none'))}"/></properties>`;
  const out = `<system-out>${safe}</system-out>`;
  return `<testcase classname="${esc(xmlSafe(r.suite))}" name="${esc(xmlSafe(c.id))}" time="0">${props}${inner}${out}</testcase>`;
}

export function toJunit(r) {
  const cases = r.cases.map(c => junitCase(r, c)).join('');
  const m = r.metrics;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<testsuite name="${esc(xmlSafe(r.suite))}" tests="${m.caseCount}" failures="${m.failed}" errors="${m.errors + m.inconclusive + m.notSupported}" skipped="${m.skipped}" time="0">${cases}</testsuite>\n`;
}
