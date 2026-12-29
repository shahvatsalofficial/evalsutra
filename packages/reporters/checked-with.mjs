// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Optional "Checked with EvalSutra" text. Off by default. Plain text, no link, no tracking, no network.
import { esc } from './theme.mjs';

export function checkedWithText(report, version) {
  const gate = String(report.releaseGate ?? 'UNKNOWN').replace(/[^A-Z_]/g, '');
  const m = report.metrics ?? {};
  return `Checked with EvalSutra ${version}: ${gate}, ${Number(m.passed) || 0} of ${Number(m.caseCount) || 0} cases passed`;
}

export function withFooter(format, body, text) {
  if (format === 'md') return `${body.trimEnd()}\n\n---\n${text}\n`;
  if (format === 'html') {
    const footer = `<footer><p>${esc(text)}</p></footer>`;
    const at = body.lastIndexOf('</body>');
    return at < 0 ? body + footer : body.slice(0, at) + footer + body.slice(at);
  }
  if (format === 'junit') return `${body.trimEnd()}\n<!-- ${text.replace(/--+/g, '-')} -->\n`;
  return body;
}
