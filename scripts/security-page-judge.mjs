// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Shared list of "Security at a glance" items and the pure judgement used by the headless browser check.

export const REQUIRED_ITEMS = [
  'Private vulnerability reporting',
  'security.txt',
  'Response times',
  'OpenSSF Scorecard',
  'OpenSSF Best Practices badge',
  'Pinned actions',
  'CodeQL',
  'Dependabot',
  'SLSA level',
  'Supported Node versions',
  'Releases that get security fixes',
  'Deprecation notice',
  'CVE path'
];

export function judgeSecurityPage(m) {
  if (!m || !Array.isArray(m.items)) return ['NOT_RUN: security page metrics missing'];
  const errors = [];
  if (m.scrollWidth > m.viewport + 1) errors.push(`page overflow: ${m.scrollWidth}px wide in a ${m.viewport}px viewport`);
  for (const item of REQUIRED_ITEMS) if (!m.items.includes(item)) errors.push(`missing item: ${item}`);
  for (const item of m.itemsWithoutLink) errors.push(`${item}: no proof link`);
  if (!m.figureVisible) errors.push('the page picture is not visible');
  for (const what of m.clipped) errors.push(`${what} extends outside the viewport`);
  return errors;
}
