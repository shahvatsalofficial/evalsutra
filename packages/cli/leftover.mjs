// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { atomicWrite } from '../core/atomic.mjs';
import { explainMarkdown, explainReport } from '../core/explain.mjs';
import { egressStatement, scanOffline } from '../core/offline.mjs';
import { redact } from '../core/security.mjs';
import { verifyBytes } from '../core/sign.mjs';
import { ROOT } from './install.mjs';

const sha256 = buf => createHash('sha256').update(buf).digest('hex');

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walkFiles(p, out);
    else out.push(p);
  }
  return out;
}

export function docsText() {
  const faq = JSON.parse(readFileSync(join(ROOT, 'docs/faq.json'), 'utf8'));
  const lines = ['EvalSutra AI offline FAQ', '', 'Questions:'];
  for (const item of faq.items) lines.push(`- ${item.q} ${item.a}`);
  lines.push('', 'Full FAQ: documents/evalsutra/11-faq-and-glossary.md');
  return lines.join('\n') + '\n';
}

export function completionScript(shell) {
  const cmds = 'demo doctor init validate run compare report gate install uninstall list-skills audit matrix trace repro verify-report pass-at-k intel scan deps expose import export sign verify map pack leak case baseline judge review migrate mcp docs explain support-bundle verify-install completion offline-check';
  if (shell === 'powershell') return `Register-ArgumentCompleter -Native -CommandName evalsutra -ScriptBlock { param($wordToComplete) '${cmds}'.Split(' ') | Where-Object { $_ -like "$wordToComplete*" } }\n`;
  if (shell === 'bash') return `# evalsutra completion\ncomplete -W "${cmds}" evalsutra\n`;
  throw new Error('--shell must be bash or powershell');
}

export function supportBundle({ input, outDir, force }) {
  const raw = readFileSync(resolve(input), 'utf8');
  const clean = redact(raw);
  if (clean === raw && /gh[pousr]_|BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}/.test(raw)) {
    throw new Error('support-bundle refused: secret pattern remained after redact');
  }
  mkdirSync(outDir, { recursive: true });
  atomicWrite(join(outDir, 'support.json'), JSON.stringify({
    schemaVersion: 1,
    redacted: true,
    note: 'Secret values are removed. Do not paste private traces into a public issue.',
    body: clean
  }, null, 2) + '\n', { force });
  return { out: join(outDir, 'support.json'), redacted: true, bytes: clean.length };
}

export function verifyInstall({ dir = ROOT } = {}) {
  const sumsPath = join(dir, 'SHA256SUMS');
  const files = walkFiles(join(dir, 'packages')).concat([join(dir, 'package.json')]);
  const hashes = Object.fromEntries(files.filter(existsSync).map(f => [relative(dir, f).replace(/\\/g, '/'), sha256(readFileSync(f))]));
  const sigPath = join(dir, 'SHA256SUMS.sig');
  const pubPath = join(dir, 'release.pub');
  if (existsSync(sigPath) && existsSync(pubPath) && existsSync(sumsPath)) {
    const okSig = verifyBytes(readFileSync(sumsPath), readFileSync(sigPath, 'utf8').trim(), readFileSync(pubPath, 'utf8'));
    if (!okSig) return { ok: false, mode: 'signed-manifest', problems: ['SHA256SUMS signature failed'], files: Object.keys(hashes).length };
  }
  if (!existsSync(sumsPath)) {
    return { ok: true, mode: 'local-hash', files: Object.keys(hashes).length, hashes, note: 'No SHA256SUMS in this folder. Local hashes only. A GitHub Release tarball includes SHA256SUMS.' };
  }
  const expected = new Map();
  for (const line of readFileSync(sumsPath, 'utf8').split(/\r?\n/)) {
    const m = /^([a-f0-9]{64})\s+\*?(.+)$/.exec(line.trim());
    if (m) expected.set(m[2].replace(/\\/g, '/'), m[1]);
  }
  const problems = [];
  for (const [name, hex] of Object.entries(hashes)) {
    if (!expected.has(name)) continue;
    if (expected.get(name) !== hex) problems.push(name);
  }
  const signed = existsSync(sigPath) && existsSync(pubPath);
  return { ok: problems.length === 0, mode: signed ? 'signed-sha256sums' : 'sha256sums', problems, files: Object.keys(hashes).length };
}

export function handleLeftover(command, ctx) {
  const { arg, flag, out } = ctx;
  if (command === 'docs') {
    if (flag('json')) out(JSON.parse(readFileSync(join(ROOT, 'docs/faq.json'), 'utf8')));
    else process.stdout.write(docsText());
    return true;
  }
  if (command === 'explain') {
    const path = arg('in');
    if (!path) throw new Error('--in is required');
    const report = ctx.loadReport(path);
    if (flag('json')) out(explainReport(report));
    else process.stdout.write(explainMarkdown(report));
    return true;
  }
  if (command === 'support-bundle') {
    const input = arg('in');
    if (!input) throw new Error('--in is required');
    const outDir = resolve(arg('out', 'artifacts/support'));
    out(supportBundle({ input, outDir, force: flag('force') }));
    return true;
  }
  if (command === 'verify-install') {
    const result = verifyInstall({ dir: resolve(arg('dir', ROOT)) });
    out(result);
    if (!result.ok) process.exitCode = 4;
    return true;
  }
  if (command === 'completion') {
    const script = completionScript(arg('shell', 'bash'));
    if (flag('json')) out({ shell: arg('shell', 'bash'), script });
    else process.stdout.write(script);
    return true;
  }
  if (command === 'offline-check') {
    const hits = scanOffline(ROOT);
    out({ hits, egress: egressStatement(), ok: hits.length === 0 });
    if (hits.length) process.exitCode = 2;
    return true;
  }
  return false;
}
