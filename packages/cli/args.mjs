// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

const BOOL = new Set(['help', 'json', 'dry-run', 'bad', 'allow-lost-evidence', 'consent', 'lock', 'history', 'sandbox', 'upgrade', 'network', 'require-signature', 'security', 'verify-own', 'force', 'verbose', 'badge']);

export function parseArgv(argv) {
  const flags = Object.create(null);
  const positional = [];
  const unknown = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { positional.push(...argv.slice(i + 1)); break; }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      let name, value;
      if (eq > 2) { name = a.slice(2, eq); value = a.slice(eq + 1); }
      else {
        name = a.slice(2);
        const next = argv[i + 1];
        if (!BOOL.has(name) && next !== undefined && !next.startsWith('--')) { value = next; i++; }
        else value = true;
      }
      if (!name) unknown.push(a);
      else flags[name] = value;
    } else if (a.startsWith('-') && a !== '-') unknown.push(a);
    else positional.push(a);
  }
  return { flags, positional, unknown };
}

export function didYouMean(name, allowed) {
  let best = null, score = Infinity;
  for (const cand of allowed) {
    const d = levenshtein(name, cand);
    if (d < score) { score = d; best = cand; }
  }
  return score <= 2 ? best : null;
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[m][n];
}

export const COMMAND_FLAGS = {
  demo: ['bad', 'out', 'help', 'json', 'force'],
  doctor: ['json', 'help', 'sandbox', 'upgrade', 'suite', 'observations', 'reports'],
  init: ['dir', 'help', 'security', 'template'],
  validate: ['suite', 'kind', 'in', 'help', 'json'],
  run: ['suite', 'observations', 'out', 'runner', 'dry-run', 'help', 'json', 'consent', 'timeout', 'force'],
  compare: ['baseline', 'candidate', 'out', 'report', 'allow-lost-evidence', 'help', 'json', 'force'],
  report: ['in', 'format', 'badge', 'help'],
  gate: ['report', 'policy', 'help', 'json'],
  install: ['ide', 'project', 'skills', 'dry-run', 'help'],
  uninstall: ['ide', 'project', 'dry-run', 'help'],
  'list-skills': ['help'],
  audit: ['out', 'help', 'json', 'force'],
  matrix: ['help', 'json'],
  trace: ['input', 'forbid', 'allow', 'help', 'json'],
  repro: ['suite', 'observations', 'report', 'out', 'expect-digest', 'help', 'json', 'force'],
  'verify-report': ['in', 'help', 'json'],
  'pass-at-k': ['n', 'c', 'k', 'help', 'json'],
  intel: ['dir', 'from', 'out', 'url', 'network', 'help', 'json'],
  scan: ['path', 'lock', 'format', 'fail-on', 'help', 'json', 'history', 'baseline', 'verify-own', 'consent'],
  deps: ['dir', 'help', 'json'],
  expose: ['in', 'help', 'json'],
  import: ['source', 'in', 'out', 'help', 'json'],
  export: ['in', 'format', 'help', 'json'],
  sign: ['in', 'key', 'out', 'help', 'json'],
  verify: ['in', 'sig', 'pub', 'require-signature', 'help', 'json'],
  map: ['standard', 'help', 'json'],
  pack: ['report', 'out', 'help', 'json'],
  leak: ['provider', 'help', 'json'],
  case: ['trace', 'id', 'out', 'help', 'json'],
  baseline: ['dir', 'report', 'help', 'json'],
  judge: ['in', 'help', 'json'],
  review: ['in', 'help', 'json'],
  migrate: ['in', 'out', 'help', 'json'],
  mcp: ['help'],
  docs: ['help', 'json'],
  explain: ['in', 'help', 'json'],
  'support-bundle': ['in', 'out', 'help', 'json', 'force'],
  'verify-install': ['dir', 'manifest', 'help', 'json'],
  completion: ['shell', 'help', 'json'],
  'offline-check': ['help', 'json']
};

export function checkFlags(command, flags) {
  const allowed = COMMAND_FLAGS[command];
  if (!allowed) return [];
  const errors = [];
  for (const name of Object.keys(flags)) {
    if (!allowed.includes(name)) {
      const hint = didYouMean(name, allowed);
      errors.push(hint ? `unknown flag --${name}; did you mean --${hint}?` : `unknown flag --${name}`);
    }
  }
  return errors;
}

export function requireFlag(flags, name) {
  const v = flags[name];
  if (v === undefined || v === true || v === '') throw new Error(`--${name} is required`);
  if (typeof v !== 'string') throw new Error(`--${name} needs a value`);
  if (v.length > 4096) throw new Error(`--${name} is too long`);
  return v;
}
