// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { loadBundle } from './intel.mjs';

export function applyPolicy(report, policy = {}, { now = Date.now() } = {}) {
  const m = report.metrics ?? {};
  const reasons = [];
  if (report.releaseGate === 'NO_GO') reasons.push('report gate is NO_GO');
  if ((m.criticalFailures ?? 0) > 0) reasons.push('critical failure');
  if (policy.minPassRate !== undefined && (m.passRate ?? 0) < policy.minPassRate) reasons.push(`passRate < ${policy.minPassRate}`);
  if (policy.minCoverage !== undefined && (m.coverage ?? 0) < policy.minCoverage) reasons.push(`coverage < ${policy.minCoverage}`);
  if ((policy.maxInconclusive ?? 0) < (m.inconclusive ?? 0)) reasons.push('inconclusive cases exceed policy');
  if (policy.maxFailures !== undefined && (m.failed ?? 0) > policy.maxFailures) reasons.push(`failures exceed ${policy.maxFailures}`);
  if (policy.minReliability !== undefined && (m.reliability ?? 0) < policy.minReliability) reasons.push(`reliability < ${policy.minReliability}`);
  if (policy.requiredCases) {
    const ids = new Set((report.cases ?? []).map(c => c.id));
    for (const id of policy.requiredCases) if (!ids.has(id)) reasons.push(`required case missing: ${id}`);
  }
  if (policy.tags) {
    for (const [tag, rule] of Object.entries(policy.tags)) {
      const tagged = (report.cases ?? []).filter(c => (c.tags ?? []).includes(tag) && (c.status === 'pass' || c.status === 'fail'));
      const rate = tagged.length ? tagged.filter(c => c.status === 'pass').length / tagged.length : null;
      if (rule.minPassRate !== undefined && (rate === null || rate < rule.minPassRate)) reasons.push(`tag ${tag} passRate below ${rule.minPassRate}`);
    }
  }
  if (policy.maxIntelAgeDays !== undefined) {
    const intel = loadBundle({ now });
    if (intel.status === 'not_checked') reasons.push('intel bundle not_checked');
    else if ((intel.ageDays ?? 999) > policy.maxIntelAgeDays) reasons.push(`intel bundle older than ${policy.maxIntelAgeDays} days`);
  }
  if (policy.waivers) {
    for (const w of policy.waivers) {
      if (Date.parse(w.expiresAt) <= now) reasons.push(`waiver expired: ${w.caseId}`);
    }
  }
  const noGo = reasons.some(x => !x.startsWith('coverage') && !x.startsWith('inconclusive'));
  const decision = noGo ? 'NO_GO' : (reasons.length || report.releaseGate === 'REVIEW') ? 'REVIEW' : 'GO_CANDIDATE';
  return { decision, reasons, note: 'GO_CANDIDATE is not deployment approval.' };
}
