#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { atomicWrite } from '../core/atomic.mjs';
import { egressStatement } from '../core/offline.mjs';
import { handleLeftover } from './leftover.mjs';
import { resolve, join, dirname } from 'node:path';
import { readJson, validateSuite, evaluateSuite, compareReports, makeMarkdown, makeCompareMarkdown, verifyReport, reportDigestPayload, SCORING_VERSION } from '../core/evaluate.mjs';
import { digest, redact } from '../core/security.mjs';
import { analyzeTrace } from '../core/trace.mjs';
import { exportCapsule, verifyCapsule } from '../core/capsule.mjs';
import { validateKind, SCHEMA_KINDS } from '../core/schema.mjs';
import { toHtml, toJunit, toCompareHtml } from '../reporters/index.mjs';
import { checkedWithText, withFooter } from '../reporters/checked-with.mjs';
import { passAtK } from '../core/stats.mjs';
import { install, uninstall, listSkills, ROOT, IDE_DIRS } from './install.mjs';
import { parseArgv, checkFlags, requireFlag } from './args.mjs';
import { handleMore, doctorSandbox, copyTemplate, applyPolicy } from './more.mjs';
import { upgradeCheck } from '../core/upgrade.mjs';
import { scanPath } from '../core/secretscan.mjs';

export const VERSION = readJson(join(ROOT, 'package.json')).version;
// Exit codes: 0 ok, 1 usage/runtime error, 2 NO_GO/regression/FAIL, 3 REVIEW/INCONCLUSIVE, 4 invalid evidence.
const HELP = {
  _: `EvalSutra AI ${VERSION} — offline, keyless agent evaluation\n\nCommands:\n  demo | doctor | init | validate | run | compare | report | gate\n  install | uninstall | list-skills | matrix | trace | repro | audit\n  verify-report | pass-at-k | intel | scan | deps | expose | import | export\n  sign | verify | map | pack | leak | case | baseline | judge | review | migrate | mcp\n  docs | explain | support-bundle | verify-install | completion | offline-check\n\nRun "evalsutra <command> --help". Global: --json`,
  demo: 'demo [--bad] [--out dir]  Run the bundled demo suite on bundled synthetic observations (works from any folder). --bad uses failing evidence (exit 2).',
  doctor: 'doctor [--json] [--sandbox] [--upgrade]  Print environment facts. --sandbox prints a sandbox verdict. --upgrade re-grades the demo suite against golden reports.',
  init: 'init [--dir path] [--security] [--template name]  Write a starter suite and observations (never overwrites).',
  validate: 'validate --suite path | validate --kind suite|observations|trace|report|capsule|policy --in path',
  run: 'run --suite path --observations path --out dir [--runner replay|command] [--consent] [--dry-run] [--force]\n  Writes report.json/.md/.html and junit.xml atomically. Refuses to overwrite unless --force. Replay is the default. --runner command needs --consent. --suite and --observations are required.',
  compare: 'compare --baseline report.json --candidate report.json [--out file] [--report md|html] [--allow-lost-evidence]',
  report: 'report --in report.json --format md|html|junit|badge [--badge]  badge prints a plain-text "Checked with EvalSutra" line. --badge adds it as a report footer. Off by default.',
  gate: 'gate --report report.json [--policy policy.json]  Apply a stricter policy to a report. Rechecks reportDigest.',
  install: 'install --ide claude|cursor|codex|gemini|copilot --project path [--skills a,b] [--dry-run]',
  uninstall: 'uninstall --ide ... --project path [--dry-run]  Removes unmodified EvalSutra files only.',
  'list-skills': 'list-skills',
  audit: 'audit [--out dir]  Independent self-audit of grader accuracy, reproducibility, evidence rules, skills, secrets, licence. Writes audit-report.json/.md/.html.',
  matrix: 'matrix  Host compatibility matrix (verified vs unknown).',
  trace: 'trace analyze --input trace.json [--forbid a,b] [--allow a,b]',
  repro: 'repro export --suite s --observations o --report r --out dir | repro verify dir [--expect-digest hex]',
  'verify-report': 'verify-report --in report.json  Recompute reportDigest and derived metrics. Exit 4 on mismatch.',
  'pass-at-k': 'pass-at-k --n trials --c correct --k k  Unbiased pass@k estimator.',
  intel: 'intel status [--dir d] | intel update --from d --out d  Offline bundle status. update copies a local signed bundle; --network is opt-in.',
  scan: 'scan [path] [--lock] [--history] [--baseline file] [--format json|sarif|text|gitleaks|trufflehog] [--fail-on severity]  Static MCP/skill/secret review. Never prints secret values.',
  deps: 'deps [--dir d]  Offline lockfile and intel match for the project under test.',
  expose: 'expose --in file  Tech-stack exposure checks from the rule pack.',
  import: 'import <source> --in file [--out file]  Import a recorded trace as imported_trace.',
  export: 'export --in report.json --format sarif|otlp|summary|comment|prometheus',
  sign: 'sign --in file --key private.pem [--out file]  Ed25519 signature over canonical JSON.',
  verify: 'verify --in file --sig file --pub pubkey.pem  Offline signature check.',
  map: 'map --standard owasp-agentic|owasp-llm|owasp-mcp|mitre-atlas',
  pack: 'pack --report report.json [--out dir]  Evidence pack. Not a compliance claim.',
  leak: 'leak plan <provider> | leak report  Private leak response. Never posts.',
  case: 'case from-trace --trace file --id kebab-id [--out file]  Propose a regression case. Never overwrites.',
  baseline: 'baseline save|list|compare [--dir d] [--report r]',
  judge: 'judge [--in labels.json]  Calibration report. model_judge cannot prove a pass.',
  review: 'review --in labels.json  Export human labels with a digest.',
  migrate: 'migrate --in file [--out file]  Migrate a schemaVersion 1 document.',
  mcp: 'mcp  Read-only MCP stdio server.',
  docs: 'docs  Print the offline FAQ from docs/faq.json.',
  explain: 'explain --in report.json [--json]  Plain-language gate, reason, and next step.',
  'support-bundle': 'support-bundle --in file --out dir [--force]  Redacted diagnostic bundle. Never prints secret values.',
  'verify-install': 'verify-install [--dir path] [--manifest file]  Check installed files against install-manifest.sha256, or a trusted copy. Exit 0 or 1. No network.',
  completion: 'completion --shell bash|powershell  Print a shell completion script.',
  'offline-check': 'offline-check  Fail if default packages import network or process APIs.'
};

const raw = process.argv.slice(2);
let command = raw[0];
const parsed = parseArgv(raw.slice(1));
const flags = parsed.flags;
if (command === 'demo' && flags.help !== true && !raw.includes('--help')) {
  const demoErrors = checkFlags('demo', flags);
  if (demoErrors.length) { console.error(demoErrors.join('\n')); process.exit(1); }
  const obs = flags.bad === true ? 'examples/demo-observations-bad.json' : 'examples/demo-observations.json';
  command = 'run';
  delete flags.bad;
  flags.suite = join(ROOT, 'suites/demo.json');
  flags.observations = join(ROOT, obs);
  if (flags.out === undefined) flags.out = 'artifacts/demo';
  flags.force = true;
}

const flag = n => flags[n] === true || (flags[n] !== undefined && flags[n] !== false);
const arg = (n, d) => (flags[n] !== undefined && flags[n] !== true ? String(flags[n]) : d);
const out = v => console.log(redact(JSON.stringify(v, null, 2)));
const fail = (msg, code = 1) => { console.error(redact(String(msg))); process.exitCode = code; };

function compat() {
  const hosts = Object.entries(IDE_DIRS).map(([host, dir]) => ({
    host, skillDir: dir,
    projectInstall: 'verified (file copy tested in CI on this repo)',
    skillDiscovery: 'unknown (not tested in a live host)', headlessExecution: 'unknown', traceExport: 'unknown', subagents: 'unknown'
  }));
  return { schemaVersion: 1, note: 'Only file-level install is tested. Live host behavior is unverified.', hosts };
}

function loadReport(path) {
  const r = readJson(resolve(path));
  const v = verifyReport(r);
  if (!v.ok) { const err = new Error(`tampered or inconsistent report: ${v.problems.join('; ')}`); err.exitCode = 4; throw err; }
  return r;
}

try {
  if (!command || command === 'help' || command === '--help' || command === '-h') console.log(HELP._);
  else if (command === '--version' || command === '-v') {
    console.log(VERSION);
    if (raw.includes('--verbose') || process.argv.includes('--verbose')) console.log(egressStatement());
  }
  else {
    const flagErrors = checkFlags(command === 'trace' || command === 'repro' ? command : command, flags);
    if (parsed.unknown.length) fail(`Unknown option: ${parsed.unknown.join(' ')}`, 1);
    else if (flagErrors.length) fail(flagErrors.join('\n'), 1);
    else if (flag('help') && HELP[command]) console.log(HELP[command]);
    else if (command === 'doctor') {
      if (flag('upgrade')) {
        const suite = readJson(resolve(arg('suite', join(ROOT, 'suites/demo.json'))));
        const observations = readJson(resolve(arg('observations', join(ROOT, 'examples/demo-observations.json'))));
        const reportsDir = resolve(arg('reports', join(ROOT, 'fixtures/reports')));
        const result = upgradeCheck({ suite, observations, reportsDir, provenance: { tool: `evalsutra@${VERSION}`, node: process.version, platform: process.platform } });
        out(result);
        if (!result.ok) process.exitCode = 2;
      } else if (flag('sandbox')) out(doctorSandbox());
      else out({ product: 'EvalSutra AI', version: VERSION, node: process.version, platform: process.platform, scoring: SCORING_VERSION, offlineReplay: true, liveAgentExecution: 'opt-in', networkCalls: 'opt-in intel update only', egress: egressStatement(), skills: listSkills().length });
    } else if (command === 'init') {
      const dir = resolve(arg('dir', '.'));
      if (existsSync(join(dir, 'suite.json')) || existsSync(join(dir, 'observations.json'))) throw new Error(`Refusing to overwrite ${dir}`);
      if (flag('security') || arg('template')) copyTemplate(dir, arg('template'), flag('security'));
      else {
        const pairs = [['suite.json', 'suites/demo.json'], ['observations.json', 'examples/demo-observations.json']];
        mkdirSync(dir, { recursive: true });
        for (const [name, src] of pairs) atomicWrite(join(dir, name), readFileSync(join(ROOT, src)));
      }
      console.log(`Wrote suite.json and observations.json to ${dir}`);
    } else if (command === 'validate') {
      const kind = arg('kind', flags.suite !== undefined ? 'suite' : '');
      if (!SCHEMA_KINDS.includes(kind)) throw new Error(`--kind must be one of ${SCHEMA_KINDS.join(', ')}`);
      const path = kind === 'suite' && flags.suite !== undefined ? requireFlag(flags, 'suite') : requireFlag(flags, 'in');
      const data = readJson(resolve(path));
      const errors = [...(kind === 'suite' ? validateSuite(data) : []), ...validateKind(kind, data)];
      if (errors.length) fail(errors.join('\n'), 4);
      else if (kind === 'suite') console.log(`Validated ${data.cases.length} cases`);
      else console.log(`Validated ${kind}`);
    } else if (command === 'run') {
      const runner = arg('runner', 'replay');
      if (runner === 'command') {
        const handled = await handleMore('run', { flags, parsed, arg, flag, out, fail, loadReport });
        if (!handled) fail('command runner failed', 1);
      } else if (runner !== 'replay') { fail(`runner "${runner}" is not_supported; only replay and opt-in command exist`, 1); }
      else {
        const suitePath = resolve(requireFlag(flags, 'suite'));
        const obsPath = resolve(requireFlag(flags, 'observations'));
        const inputHits = [...scanPath(suitePath), ...scanPath(obsPath)].filter(f => f.severity === 'critical');
        if (inputHits.length) console.error(`scan: ${inputHits.length} critical fingerprints in inputs; values omitted`);
        const suite = readJson(suitePath);
        const observations = readJson(obsPath);
        const dir = resolve(arg('out', 'artifacts/latest'));
        let report;
        try { report = evaluateSuite(suite, observations, { source: 'supplied local JSON observations', suiteDigest: digest(suite), observationsDigest: digest(observations), tool: `evalsutra@${VERSION}` }, { environment: { node: process.version, platform: process.platform } }); }
        catch (e) { fail(`Invalid evidence: ${e.message}`, 4); }
        if (report) {
          report.reportDigest = digest(reportDigestPayload(report));
          const files = ['report.json', 'report.md', 'report.html', 'junit.xml'].map(f => join(dir, f));
          if (!flag('dry-run')) {
            mkdirSync(dir, { recursive: true });
            const force = flag('force');
            atomicWrite(files[0], redact(JSON.stringify(report, null, 2) + '\n'), { force });
            atomicWrite(files[1], redact(makeMarkdown(report)), { force });
            atomicWrite(files[2], redact(toHtml(report)), { force });
            atomicWrite(files[3], redact(toJunit(report)), { force });
            const outHits = scanPath(dir).filter(f => f.severity === 'critical');
            if (outHits.length) { const err = new Error(`scan found ${outHits.length} critical secret fingerprints in outputs; values omitted`); err.exitCode = 2; throw err; }
          }
          console.log(`${report.releaseGate}: ${report.gateReason}`);
          out({ gate: report.releaseGate, reason: report.gateReason, coverage: report.metrics.coverage, passRate: report.metrics.passRate, reportDigest: report.reportDigest, dryRun: flag('dry-run'), files });
          if (report.releaseGate === 'NO_GO') process.exitCode = 2; else if (report.releaseGate === 'REVIEW') process.exitCode = 3;
        }
      }
    } else if (command === 'compare') {
      const baseline = loadReport(requireFlag(flags, 'baseline'));
      const candidate = loadReport(requireFlag(flags, 'candidate'));
      const result = compareReports(baseline, candidate, { allowLostEvidence: flag('allow-lost-evidence') });
      const output = resolve(arg('out', 'artifacts/compare.json'));
      mkdirSync(dirname(output), { recursive: true }); atomicWrite(output, redact(JSON.stringify(result, null, 2) + '\n'), { force: flag('force') });
      const fmt = arg('report');
      if (fmt === 'md') process.stdout.write(redact(makeCompareMarkdown(result)));
      else if (fmt === 'html') process.stdout.write(redact(toCompareHtml(result)));
      else if (fmt) throw new Error('--report must be md or html');
      else out({ verdict: result.verdict, regressions: result.regressions.length, improvements: result.improvements.length, lostEvidence: result.lostEvidence.length, confounders: result.confounders, signTest: result.pairs.signTestP === null ? 'n too small' : result.pairs.signTestP, output });
      if (result.verdict === 'FAIL') process.exitCode = 2; else if (result.verdict === 'INCONCLUSIVE') process.exitCode = 3;
    } else if (command === 'report') {
      const r = loadReport(requireFlag(flags, 'in'));
      const fmt = arg('format', 'md');
      const fns = { md: makeMarkdown, html: toHtml, junit: toJunit, badge: rep => `${checkedWithText(rep, VERSION)}\n` };
      if (!Object.hasOwn(fns, fmt)) throw new Error('--format must be md, html, junit or badge');
      const body = fns[fmt](r);
      process.stdout.write(redact(flags.badge === true ? withFooter(fmt, body, checkedWithText(r, VERSION)) : body));
    } else if (command === 'gate') {
      const r = loadReport(requireFlag(flags, 'report'));
      const p = arg('policy') ? readJson(resolve(arg('policy'))) : {};
      const decided = applyPolicy(r, p);
      out(decided);
      process.exitCode = decided.decision === 'NO_GO' ? 2 : decided.decision === 'REVIEW' ? 3 : 0;
    } else if (command === 'install') {
      const r = install({ ide: arg('ide'), project: resolve(arg('project', '.')), skills: arg('skills'), dryRun: flag('dry-run') });
      console.log(`${r.dryRun ? 'Would install' : 'Installed'} ${r.files.length} project-local skill(s) in ${r.base}\nNo API keys or global files modified.`);
      if (r.dryRun) r.files.forEach(f => console.log('  ' + f));
    } else if (command === 'uninstall') {
      out(uninstall({ ide: arg('ide'), project: resolve(arg('project', '.')), dryRun: flag('dry-run') }));
    } else if (command === 'audit') {
      const { runAudit, auditMarkdown, auditHtml } = await import('../audit/audit.mjs');
      const a = runAudit();
      if (arg('out')) {
        const d = resolve(arg('out'));
        mkdirSync(d, { recursive: true });
        const force = flag('force');
        atomicWrite(join(d, 'audit-report.json'), JSON.stringify(a, null, 2) + '\n', { force });
        atomicWrite(join(d, 'audit-report.md'), auditMarkdown(a), { force });
        atomicWrite(join(d, 'audit-report.html'), auditHtml(a), { force });
      }
      out({ verdict: a.verdict, passed: a.passed, failed: a.failed, total: a.total, out: arg('out') ?? null });
      if (a.failed) process.exitCode = 2;
    } else if (command === 'list-skills') listSkills().forEach(s => console.log(s));
    else if (command === 'matrix') out(compat());
    else if (command === 'trace' && parsed.positional[0] === 'analyze') {
      const list = k => arg(k) ? arg(k).split(',') : undefined;
      const res = analyzeTrace(readJson(resolve(requireFlag(flags, 'input'))), { forbidden: list('forbid') ?? [], allowed: list('allow') ?? null });
      out(res);
      process.exitCode = res.status === 'fail' ? 2 : res.status === 'inconclusive' ? 3 : 0;
    } else if (command === 'repro' && parsed.positional[0] === 'export') {
      const rd = k => readFileSync(resolve(requireFlag(flags, k)), 'utf8');
      const m = exportCapsule({ outDir: resolve(requireFlag(flags, 'out')), files: { 'suite.json': rd('suite'), 'observations.json': rd('observations'), 'report.json': rd('report') }, meta: { tool: `evalsutra@${VERSION}`, node: process.version, platform: process.platform, scoring: SCORING_VERSION }, force: flag('force') });
      out({ files: m.files, signed: m.signed, note: m.note, manifestDigest: m.manifestDigest });
    } else if (command === 'repro' && parsed.positional[0] === 'verify') {
      const v = verifyCapsule(resolve(parsed.positional[1] ?? '.'), { expectDigest: arg('expect-digest') });
      console.log(v.note);
      out(v); if (!v.ok) process.exitCode = 4;
    } else if (command === 'verify-report') {
      const r = readJson(resolve(requireFlag(flags, 'in')));
      const v = verifyReport(r);
      out(v); if (!v.ok) process.exitCode = 4;
    } else if (command === 'pass-at-k') {
      const n = Number(requireFlag(flags, 'n')), c = Number(requireFlag(flags, 'c')), k = Number(requireFlag(flags, 'k'));
      out({ n, c, k, passAtK: passAtK(n, c, k) });
    } else if (handleLeftover(command, { flags, parsed, arg, flag, out, fail, loadReport })) {
      /* handled */
    } else if (await handleMore(command, { flags, parsed, arg, flag, out, fail, loadReport })) {
      /* handled */
    } else fail(`Unknown command: ${raw.join(' ')}\n\n${HELP._}`);
  }
} catch (e) {
  const msg = String(e.message);
  const code = e.exitCode === 2 ? 2 : e.exitCode === 4 || msg.startsWith('cannot read JSON') || msg.startsWith('tampered') || msg.includes('observations.cases') || msg.includes('schemaVersion') || msg.includes('suite must') || msg.includes('trace.events') ? 4 : 1;
  fail(`EvalSutra error: ${msg}`, code);
}
