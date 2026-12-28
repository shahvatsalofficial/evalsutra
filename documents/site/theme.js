// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Runs in <head> before paint. Auto follows the device. Saved choice wins.
(function () {
  const allowed = { light: 1, dark: 1, mix: 1, auto: 1 };
  let saved = 'light';
  try {
    const raw = localStorage.getItem('es-theme');
    if (allowed[raw]) saved = raw;
  } catch (e) { /* storage blocked: stay light */ }
  let t = saved;
  if (saved === 'auto') {
    t = 'light';
    try { if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) t = 'dark'; } catch (e2) { /* stay light */ }
  }
  document.documentElement.setAttribute('data-theme', t);
  document.documentElement.setAttribute('data-theme-choice', saved);
})();
