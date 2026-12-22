// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Plain-language verdict text. No new scoring: this only restates the report.

const NEXT = {
  NO_GO: 'Do not ship. Fix the failing case, record new evidence, and run EvalSutra again.',
  REVIEW: 'Do not treat this as a pass. Collect the missing evidence named in the reason, then run again.',
  GO_CANDIDATE: 'Recorded evidence met the suite thresholds. A person still decides whether to ship. GO_CANDIDATE is not deployment approval.'
};

export function explainReport(report) {
  if (!report || typeof report !== 'object') throw new Error('explain needs a report object');
  const gate = String(report.releaseGate ?? 'REVIEW');
  const reason = String(report.gateReason ?? 'no reason recorded');
  const next = NEXT[gate] ?? NEXT.REVIEW;
  const proven = [];
  const unproven = [];
  for (const c of report.cases ?? []) {
    if (c.status === 'pass' || c.status === 'fail') proven.push(c.id);
    else unproven.push(`${c.id}:${c.status}`);
  }
  return {
    gate,
    reason,
    summary: `${gate}: ${reason}`,
    next,
    proven,
    unproven,
    warning: 'GO_CANDIDATE is not deployment approval.'
  };
}

export function explainMarkdown(report) {
  const e = explainReport(report);
  return `# What this result means\n\n**${e.summary}**\n\n${e.next}\n\nProven cases: ${e.proven.join(', ') || 'none'}.\n\nNot proven: ${e.unproven.join(', ') || 'none'}.\n\n${e.warning}\n`;
}
