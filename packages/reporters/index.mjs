// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { esc, badge, page } from './theme.mjs';

const pct = v => v === null || v === undefined ? 'not measured' : `${(v * 100).toFixed(1)}%`;

export function xmlSafe(s) {
  return String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

function stackedBar(m) {
  const total = Math.max(1, m.caseCount || 0);
  const parts = [
    ['pass', m.passed, 'Passed'],
    ['fail', m.failed, 'Failed'],
    ['inconclusive', (m.inconclusive || 0) + (m.errors || 0) + (m.notSupported || 0), 'Inconclusive or error']
  ];
  const segs = parts.map(([k, n, label]) => {
    const w = Math.round((n / total) * 100);
    return `<span class="seg ${k}" style="width:${w}%" title="${esc(label)} ${n}">${esc(label)} ${n}</span>`;
  }).join('');
  return `<figure class="chart"><figcaption>Case status: ${m.passed} passed, ${m.failed} failed, ${(m.inconclusive || 0) + (m.errors || 0) + (m.notSupported || 0)} inconclusive or error</figcaption><div class="stack" role="img" aria-label="Stacked status bar">${segs}</div></figure>`;
}

function sourceMix(cases) {
  const counts = {};
  for (const c of cases) counts[c.sourceType ?? 'none'] = (counts[c.sourceType ?? 'none'] || 0) + 1;
  return Object.entries(counts).map(([k, n]) => `${esc(k)} ${n}`).join(', ') || 'none';
}

export function toHtml(r) {
  const m = r.metrics, ci = m.caseLevel?.passRateCI95;
  const stats = [
    [pct(m.passRate), 'pass rate (scored assertions only)'], [pct(m.coverage), 'evidence coverage'],
    [`${m.passed}/${m.caseCount}`, 'cases passed'], [String(m.failed), 'failed'], [String(m.inconclusive + m.errors + m.notSupported), 'inconclusive / error'], [String(m.criticalFailures ?? 0), 'critical failures']
  ].map(([v, l]) => `<div class="card"><div class="stat">${esc(v)}<small>${esc(l)}</small></div></div>`).join('');
  const proven = (r.cases ?? []).filter(c => c.status === 'pass' || c.status === 'fail').length;
  const unproven = (r.cases ?? []).length - proven;
  const next = r.releaseGate === 'NO_GO' ? 'Do not ship. Fix the failing case and run again.' : r.releaseGate === 'REVIEW' ? 'Collect the missing evidence named in the reason, then run again.' : 'Recorded evidence met the thresholds. A person still decides. GO_CANDIDATE is not deployment approval.';
  const why = r.releaseGate === 'NO_GO' ? 'A required check failed or a threshold was missed.' : r.releaseGate === 'REVIEW' ? 'Evidence is missing or too weak to prove a pass.' : 'Recorded evidence met the suite thresholds.';
  const tags = [...new Set((r.cases ?? []).flatMap(c => c.tags ?? []))];
  const filters = ['all', 'pass', 'fail', 'inconclusive', 'critical', ...tags.map(t => `tag-${t}`)].map(f => `<a href="#filter-${esc(f)}">${esc(f)}</a>`).join(' · ');
  const rows = r.cases.map(c => `<tr class="case-row" data-status="${esc(c.status)}" data-critical="${c.critical ? 'yes' : 'no'}" data-tags="${esc((c.tags ?? []).join(' '))}"><th scope="row"><a href="#case-${esc(c.id)}">${esc(c.id)}</a></th><td>${badge(c.status)}</td><td>${c.critical ? 'yes' : 'no'}</td><td>${esc(c.sourceType ?? 'none')}</td><td>${c.assertions.map(a => `${esc(a.type)}: ${esc(a.status)}${a.reason && a.reason !== 'OK' ? ` (${esc(a.reason)})` : ''}`).join('<br>')}</td></tr>`).join('');
  const details = r.cases.map(c => `<details class="case-detail" id="case-${esc(c.id)}"><summary>${esc(c.id)} ${badge(c.status)}</summary><p>Critical: ${c.critical ? 'yes' : 'no'}. Source: ${esc(c.sourceType ?? 'none')}. Tags: ${esc((c.tags ?? []).join(', ') || 'none')}.</p><ol>${c.assertions.map(a => `<li>${esc(a.type)}: ${esc(a.status)}${a.reason ? ` (${esc(a.reason)})` : ''}${a.detail ? ` — ${esc(a.detail)}` : ''}</li>`).join('')}</ol>${c.reliability ? `<p>Trials: ${esc(c.reliability.n)} run, ${esc(c.reliability.c)} passed. Flaky: ${c.reliability.flaky ? 'yes' : 'no'}.</p>` : '<p>No repeated-trial reliability recorded.</p>'}</details>`).join('');
  const timeline = r.cases.map((c, i) => `<li>${i + 1}. ${esc(c.id)} — ${esc(c.status)}</li>`).join('');
  const json = esc(JSON.stringify({ suite: r.suite, releaseGate: r.releaseGate, metrics: r.metrics, cases: r.cases.map(c => ({ id: c.id, status: c.status, critical: c.critical })) }));
  const body = `<section class="hero"><p class="tag">Evaluation report</p><h1>${esc(r.suite)}</h1><p>Release gate: ${badge(r.releaseGate)}</p><p>${esc(why)} ${esc(r.gateReason ?? '')}</p><p><strong>What was proven:</strong> ${proven} case(s) have a pass or fail. <strong>What was not proven:</strong> ${unproven} case(s) are inconclusive, skipped, or unsupported.</p><p>Evidence source mix: ${sourceMix(r.cases ?? [])}.</p><p>Intel: ${esc(r.intel ?? 'not recorded')}.</p><p><strong>What to do next:</strong> ${esc(next)}</p><p>${esc(r.warning)}</p></section>
<div class="grid">${stats}</div>
${stackedBar(m)}
<p>Coverage ${pct(m.coverage)} versus pass rate ${pct(m.passRate)}.</p>
${ci ? `<p>Case-level pass rate 95% Wilson interval: <strong>${pct(ci[0])} – ${pct(ci[1])}</strong> (n=${m.caseLevel.scored}).</p>` : '<p>No scored cases: no interval can be computed.</p>'}
<h2>Filter cases</h2><p>Content stays visible without script. Jump: ${filters}.</p>
<p id="filter-all">All cases are listed below.</p>
<p id="filter-pass">Pass: ${(r.cases ?? []).filter(c => c.status === 'pass').map(c => esc(c.id)).join(', ') || 'none'}.</p>
<p id="filter-fail">Fail: ${(r.cases ?? []).filter(c => c.status === 'fail').map(c => esc(c.id)).join(', ') || 'none'}.</p>
<p id="filter-inconclusive">Inconclusive: ${(r.cases ?? []).filter(c => !['pass', 'fail'].includes(c.status)).map(c => esc(c.id)).join(', ') || 'none'}.</p>
<p id="filter-critical">Critical: ${(r.cases ?? []).filter(c => c.critical).map(c => esc(c.id)).join(', ') || 'none'}.</p>
${tags.map(t => `<p id="filter-tag-${esc(t)}">Tag ${esc(t)}: ${(r.cases ?? []).filter(c => (c.tags ?? []).includes(t)).map(c => esc(c.id)).join(', ') || 'none'}.</p>`).join('\n')}
<p>Trial reliability: ${(r.cases ?? []).filter(c => c.reliability).map(c => `${esc(c.id)} ${esc(c.reliability.c)}/${esc(c.reliability.n)}${c.reliability.flaky ? ' flaky' : ''}`).join('; ') || 'no repeated trials recorded'}.</p>
<h2>Cases</h2><div class="tablewrap"><table><caption>Status is shown as text and symbol. Phone layout stacks in print CSS.</caption><thead><tr><th>Case</th><th>Status</th><th>Critical</th><th>Evidence source</th><th>Assertions</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2>Case drill-down</h2>${details}
<h2>Per-case timeline</h2><ol>${timeline}</ol>
<h2>Provenance</h2><div class="tablewrap"><table><tbody>${Object.entries(r.provenance ?? {}).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td><code>${esc(v)}</code></td></tr>`).join('')}<tr><th scope="row">scoring</th><td><code>${esc(r.scoringVersion ?? 'scoring-v1')}</code></td></tr><tr><th scope="row">reportDigest</th><td><code>${esc(r.reportDigest ?? 'n/a')}</code></td></tr></tbody></table></div>
<h2>Same data as JSON</h2><pre><code>${json}</code></pre>
<blockquote>GO_CANDIDATE is a recommendation on recorded evidence. It is not deployment approval. Human review remains required.</blockquote>`;
  return page({ title: `EvalSutra report: ${r.suite}`, description: `Offline evaluation report for ${r.suite}`, body });
}

export function toCompareHtml(c) {
  const rows = (c.changes ?? []).map(x => `<tr><th scope="row">${esc(x.id)}</th><td>${esc(x.before)}</td><td>${esc(x.after)}</td><td>${esc(x.change)}</td></tr>`).join('');
  const body = `<section class="hero"><p class="tag">Comparison</p><h1>${esc(c.verdict)}</h1><p>${esc(c.baseline)} vs ${esc(c.candidate)}</p><p>Side-by-side case status. Missing evidence is not treated as a pass.</p></section>
<div class="tablewrap"><table><caption>Before and after status for each paired case.</caption><thead><tr><th>Case</th><th>Before</th><th>After</th><th>Change</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2>Same data as JSON</h2><pre><code>${esc(JSON.stringify({ verdict: c.verdict, changes: c.changes ?? [] }))}</code></pre>`;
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
