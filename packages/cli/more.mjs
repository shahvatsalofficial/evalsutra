// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { mkdirSync, writeFileSync, readFileSync, existsSync, cpSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { ROOT } from './install.mjs';
import { intelStatus, loadBundle } from '../core/intel.mjs';
import { updateBundle } from '../core/intel-net.mjs';
import { scanProject } from '../core/scan.mjs';
import { scanPathAsync, toSarif, toGitleaksBaseline, toTrufflehogBaseline, textReport, loadBaseline, meetsFailOn } from '../core/secretscan.mjs';
import { scanHistory } from '../core/git-history.mjs';
import { checkDeps, parseLockfiles, toCycloneDx } from '../core/deps.mjs';
import { scanExposure, coverageTable } from '../core/exposure.mjs';
import { sandboxVerdict, liveSandboxFacts } from '../core/sandbox.mjs';
import { importTrace } from '../core/importers.mjs';
import { reportSarif, reportOtlp, jobSummary, prComment, prometheus } from '../core/exporters.mjs';
import { signObject, verifyObject, loadPem } from '../core/sign.mjs';
import { applyPolicy } from '../core/policy.mjs';
import { caseFromTrace, baselineSave, baselineList, detectDrift, calibrateJudge, reviewExport, leakPlan, leakReport, mapStandard, migrateDoc, packEvidence } from '../core/features.mjs';
import { runCommand } from '../core/runner.mjs';
import { readJson } from '../core/evaluate.mjs';

export async function handleMore(command, { flags, parsed, arg, flag, out, fail, loadReport }) {
  if (command === 'intel' && parsed.positional[0] === 'status') {
    out(intelStatus({ dir: arg('dir') }));
    return true;
  }
  if (command === 'intel' && parsed.positional[0] === 'update') {
    out(await updateBundle({ from: arg('from'), dest: resolve(arg('out', 'intel-cache')), network: flag('network'), url: arg('url') }));
    return true;
  }
  if (command === 'scan') {
    const target = resolve(parsed.positional[0] ?? arg('path', '.'));
    const result = scanProject(target, { lockPath: flag('lock') ? resolve(arg('lock', '.evalsutra-scan-lock.json')) : undefined });
    const baseline = loadBaseline(arg('baseline'));
    const secrets = await scanPathAsync(target, { baseline });
    if (flag('history')) secrets.push(...scanHistory(target, { baseline }));
    if (flag('verify-own')) {
      if (!flag('consent')) throw new Error('--verify-own needs --consent and never sends a candidate key');
    }
    const fmt = arg('format', 'json');
    if (fmt === 'sarif') process.stdout.write(JSON.stringify(toSarif(secrets), null, 2) + '\n');
    else if (fmt === 'text') process.stdout.write(textReport(secrets));
    else if (fmt === 'gitleaks') process.stdout.write(JSON.stringify(toGitleaksBaseline(secrets), null, 2) + '\n');
    else if (fmt === 'trufflehog') process.stdout.write(JSON.stringify(toTrufflehogBaseline(secrets), null, 2) + '\n');
    else out({ ...result, secrets: secrets.map(s => ({ rule: s.rule, file: s.file, line: s.line, fingerprint: s.fingerprint, severity: s.severity })), verifyOwn: flag('verify-own') ? 'local checksum and format only; no provider call' : undefined });
    const failOn = arg('fail-on', 'critical');
    if (result.findings.some(f => f.severity === 'critical') || meetsFailOn(secrets, failOn)) process.exitCode = 2;
    return true;
  }
  if (command === 'deps') {
    const dir = resolve(arg('dir', '.'));
    const result = checkDeps(dir);
    out({ ...result, sbom: toCycloneDx(parseLockfiles(dir)) });
    if (result.findings.length) process.exitCode = 2;
    return true;
  }
  if (command === 'expose') {
    const text = readFileSync(resolve(arg('in')), 'utf8');
    out({ findings: scanExposure(text), coverage: coverageTable() });
    return true;
  }
  if (command === 'import') {
    const imported = importTrace(parsed.positional[0] ?? arg('source'), resolve(arg('in')));
    if (arg('out')) writeFileSync(resolve(arg('out')), JSON.stringify(imported, null, 2) + '\n');
    out(imported);
    return true;
  }
  if (command === 'export') {
    const report = loadReport(resolve(arg('in')));
    const fmt = arg('format', 'sarif');
    const fns = { sarif: reportSarif, otlp: reportOtlp, summary: jobSummary, comment: prComment, prometheus };
    if (!fns[fmt]) throw new Error('--format must be sarif, otlp, summary, comment or prometheus');
    const body = fns[fmt](report);
    process.stdout.write(typeof body === 'string' ? body : JSON.stringify(body, null, 2) + '\n');
    return true;
  }
  if (command === 'sign') {
    const obj = readJson(resolve(arg('in')));
    const signed = signObject(obj, loadPem(resolve(arg('key'))));
    if (arg('out')) writeFileSync(resolve(arg('out')), JSON.stringify(signed, null, 2) + '\n');
    out({ alg: signed.alg, signature: signed.signature });
    return true;
  }
  if (command === 'verify') {
    const obj = readJson(resolve(arg('in')));
    const ok = verifyObject(obj, readFileSync(resolve(arg('sig')), 'utf8'), loadPem(resolve(arg('pub'))));
    out({ ok, note: 'A signature proves the bytes were signed by the key holder. It does not prove the agent is safe.' });
    if (!ok) process.exitCode = 4;
    return true;
  }
  if (command === 'map') { out(mapStandard(arg('standard', 'owasp-agentic'))); return true; }
  if (command === 'pack') {
    const report = loadReport(resolve(arg('report')));
    const pack = packEvidence({ report });
    const dir = resolve(arg('out', 'artifacts/pack'));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'pack.json'), JSON.stringify(pack, null, 2) + '\n');
    out(pack);
    return true;
  }
  if (command === 'leak' && parsed.positional[0] === 'plan') { out(leakPlan(parsed.positional[1] ?? arg('provider'))); return true; }
  if (command === 'leak' && parsed.positional[0] === 'report') { out(leakReport({ provider: arg('provider', 'github'), fingerprint: 'redacted', file: 'input' })); return true; }
  if (command === 'case' && parsed.positional[0] === 'from-trace') {
    const proposed = caseFromTrace(readJson(resolve(arg('trace'))), arg('id'));
    if (arg('out')) {
      if (existsSync(resolve(arg('out')))) throw new Error('Refusing to overwrite');
      writeFileSync(resolve(arg('out')), JSON.stringify(proposed, null, 2) + '\n');
    }
    out(proposed);
    return true;
  }
  if (command === 'baseline' && parsed.positional[0] === 'save') { out({ saved: baselineSave(resolve(arg('dir', 'artifacts/baselines')), loadReport(resolve(arg('report')))) }); return true; }
  if (command === 'baseline' && parsed.positional[0] === 'list') { out({ files: baselineList(resolve(arg('dir', 'artifacts/baselines'))) }); return true; }
  if (command === 'baseline' && parsed.positional[0] === 'compare') {
    const files = baselineList(resolve(arg('dir', 'artifacts/baselines'))).map(f => JSON.parse(readFileSync(join(resolve(arg('dir', 'artifacts/baselines')), f), 'utf8')));
    out(detectDrift(files));
    return true;
  }
  if (command === 'judge') { out(calibrateJudge(readJson(resolve(arg('in', join(ROOT, 'fixtures/judge/labels.json')))))); return true; }
  if (command === 'review') { out(reviewExport(readJson(resolve(arg('in'))))); return true; }
  if (command === 'migrate') {
    const migrated = migrateDoc(readJson(resolve(arg('in'))));
    if (arg('out')) writeFileSync(resolve(arg('out')), JSON.stringify(migrated, null, 2) + '\n');
    out(migrated);
    return true;
  }
  if (command === 'mcp') {
    await import('../mcp/server.mjs');
    return true;
  }
  if (command === 'run' && arg('runner') === 'command') {
    if (!flag('consent')) { fail('live runner needs --consent', 1); return true; }
    const cmd = parsed.positional[0];
    const observation = runCommand({ command: cmd, args: parsed.positional.slice(1), consent: true, timeoutMs: Number(arg('timeout', '10000')) });
    out(observation);
    return true;
  }
  return false;
}

export function doctorSandbox() {
  const facts = liveSandboxFacts();
  return { facts: { ...facts, credentialStores: facts.credentialStores }, ...sandboxVerdict(facts) };
}

export function copyTemplate(dir, template, security) {
  mkdirSync(dir, { recursive: true });
  if (security) {
    cpSync(join(ROOT, 'suites/security/pack.json'), join(dir, 'suite.json'));
    cpSync(join(ROOT, 'examples/security-good.json'), join(dir, 'observations.json'));
    return;
  }
  if (template) {
    const src = join(ROOT, 'suites/templates', template);
    if (!existsSync(src)) throw new Error(`unknown template ${template}`);
    cpSync(join(src, 'suite.json'), join(dir, 'suite.json'));
    cpSync(join(src, 'observations-good.json'), join(dir, 'observations.json'));
  }
}

export { applyPolicy, loadBundle };
