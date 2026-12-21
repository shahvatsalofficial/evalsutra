// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { toSarif } from './secretscan.mjs';

export function reportSarif(report) {
  const findings = (report.cases ?? []).filter(c => c.status === 'fail' || c.status === 'inconclusive').map(c => ({
    rule: c.status === 'fail' ? 'case-fail' : 'lost-evidence',
    severity: c.critical ? 'critical' : 'high',
    file: c.id,
    line: 1,
    provider: c.id,
    fingerprint: c.status
  }));
  return toSarif(findings, 'evalsutra');
}

export function reportOtlp(report) {
  return {
    resourceSpans: [{
      scopeSpans: [{
        spans: (report.cases ?? []).map(c => ({
          name: `evalsutra.case.${c.id}`,
          attributes: [
            { key: 'evalsutra.status', value: { stringValue: c.status } },
            { key: 'evalsutra.gate', value: { stringValue: report.releaseGate } }
          ]
        }))
      }]
    }]
  };
}

export function jobSummary(report) {
  return `## EvalSutra\n\nGate: **${report.releaseGate}**\n\nReason: ${report.gateReason}\n\nDigest: \`${report.reportDigest ?? ''}\`\n`;
}

export function prComment(report) {
  return `<!-- evalsutra -->\nEvalSutra gate: **${report.releaseGate}** — ${report.gateReason}. GO_CANDIDATE is not deployment approval.`;
}

export function prometheus(report) {
  const m = report.metrics ?? {};
  return [
    '# TYPE evalsutra_pass_rate gauge',
    `evalsutra_pass_rate ${m.passRate ?? 0}`,
    '# TYPE evalsutra_coverage gauge',
    `evalsutra_coverage ${m.coverage ?? 0}`,
    '# TYPE evalsutra_failed gauge',
    `evalsutra_failed ${m.failed ?? 0}`
  ].join('\n') + '\n';
}
