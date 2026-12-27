// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// What the offline install page must show in a real browser. measure() runs in the page.
export function measure() {
  const visible = el => Boolean(el) && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
  return {
    diagram: [...document.querySelectorAll('main figure svg')].some(visible),
    // Furthest any content in main reaches past the viewport. Code, tables and drawings scroll inside their own box.
    overflow: Math.ceil(Math.max(0, ...[...document.querySelectorAll('main *')].filter(el => !el.closest('pre, .tw, svg') && el.getBoundingClientRect().width > 0).map(el => el.getBoundingClientRect().right - document.documentElement.clientWidth))),
    text: document.querySelector('main')?.textContent ?? ''
  };
}

export function offlinePageProblems({ diagram, overflow, text }) {
  const problems = [];
  if (!diagram) problems.push('diagram not visible');
  if (overflow > 0) problems.push(`page scrolls sideways by ${overflow}px`);
  for (const need of ['cosign verify-blob', 'verify-install', '"ok": false']) if (!text.includes(need)) problems.push(`page text missing ${need}`);
  return problems;
}

