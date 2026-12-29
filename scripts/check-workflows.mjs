#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-198: every required security and quality control exists in a workflow.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { rootFromEnv, finishCheck, isMain } from './gen-lib.mjs';
import { findActionRefs } from './check-pinned-actions.mjs';

export const NEED = ['ci.yml', 'quality.yml', 'security.yml', 'codeql.yml', 'visual.yml', 'scorecard.yml', 'pages.yml', 'release.yml', 'publish.yml', 'dependabot-automerge.yml', 'pr-title.yml', 'report-only.yml', 'safety-net.yml', 'refresh-data.yml'];

const ENDPOINT = /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+:443$/;

export function allowedEndpoints(jobBody) {
  const m = /harden-runner@[0-9a-f]{40}[^\n]*\n {8}with:\n {10}egress-policy: block\n {10}allowed-endpoints: >\n((?: {12}\S+\n)+)/.exec(jobBody);
  return m ? m[1].trim().split(/\s+/) : null;
}

export function linkHosts(text) {
  return [...new Set([...text.matchAll(/https:\/\/([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g)].map(m => m[1].toLowerCase()))].sort();
}

function markdownUnder(root, rel, deep) {
  const dir = join(root, rel);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.isDirectory()) return deep ? markdownUnder(root, `${rel}/${e.name}`, true) : [];
    return e.name.endsWith('.md') ? [`${rel}/${e.name}`] : [];
  });
}

const CONTROLS = {
  'ci.yml': [['os: [ubuntu-latest, windows-latest]', 'Windows and Linux test matrix'], ['name: CI gate', 'CI gate'], ['pack]', 'quality pack feeding CI gate'], ['scripts/check-workflows.mjs', 'quality pack check'], ['lychee', 'lychee'], ['--offline', 'internal links offline'], ['typos', 'typo check'], ['links, pack]', 'links and typos feeding CI gate'], ['diagrams, links, pack]', 'diagram render feeding CI gate'], ['test "$DIAGRAMS" = "success"', 'diagram render result in CI gate'], ['scripts/render-diagrams.mjs', 'diagram render'], ['scripts/check-scorecard.mjs --base', 'Scorecard floor guard']],
  'refresh-data.yml': [['scripts/refresh-data.mjs scorecard --pr', 'Scorecard floor raise']],
  'quality.yml': [['actionlint', 'actionlint'], ['zizmor', 'zizmor']],
  'security.yml': [['pull_request:', 'pull request trigger'], ['push:', 'push trigger'], ['schedule:', 'schedule'], ['gitleaks', 'secret scan'], ['dependency-review-action@', 'dependency review'], ['fail-on-severity: high', 'dependency review must fail on high severity'], ['allow-licenses:', 'licence allow-list'], ['osv-scanner', 'osv-scanner'], ['--x-exclude fixtures', 'OSV exclusion for fixtures'], ['scripts/osv-diff.mjs', 'OSV new-findings check'], ['harden-runner', 'harden-runner']],
  'codeql.yml': [['javascript-typescript', 'JavaScript analysis'], ['actions]', 'Actions analysis']],
  'scorecard.yml': [['results_format: sarif', 'SARIF output'], ['upload-sarif@', 'SARIF upload'], ['publish_results: true', 'published results']],
  'release.yml': [['attest-build-provenance@', 'provenance'], ['cosign sign-blob', 'signed artifacts'], ['scripts/offline-kit.mjs', 'SBOM kit']],
  'publish.yml': [['npm publish --provenance', 'npm provenance'], ['scripts/sbom.mjs', 'SBOM'], ['scripts/checksums.mjs', 'checksums']],
  'pr-title.yml': [['scripts/check-pr-title.mjs', 'title lint']],
  'report-only.yml': [['schedule:', 'schedule'], ['scripts/report-only-issue.mjs', 'scripts/report-only-issue.mjs'], ['scripts/lighthouse-report.mjs', 'Lighthouse report'], ['--scheme https', 'external link report']],
  'pages.yml': [['pages: write', 'Pages write permission'], ['id-token: write', 'id-token permission']]
};

export function jobsOf(body) {
  const at = body.search(/^jobs:\s*$/m);
  if (at < 0) return [];
  const jobs = [];
  let cur = null;
  for (const line of body.slice(at).split('\n').slice(1)) {
    const m = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (m) { cur = { id: m[1], body: '' }; jobs.push(cur); continue; }
    if (cur) cur.body += `${line}\n`;
  }
  return jobs;
}

export function workflowChecks(root) {
  const errors = [];
  const dir = join(root, '.github/workflows');
  if (!existsSync(dir)) return ['missing .github/workflows'];
  const file = rel => (existsSync(join(root, rel)) ? readFileSync(join(root, rel), 'utf8').replace(/\r\n/g, '\n') : '');
  const read = n => file(`.github/workflows/${n}`);
  for (const n of NEED) if (!read(n)) errors.push(`missing workflow ${n}`);

  for (const name of readdirSync(dir).filter(n => /\.ya?ml$/.test(n)).sort()) {
    const body = read(name);
    const top = body.split(/^jobs:/m)[0];
    if (!/^permissions:/m.test(top)) errors.push(`${name}: missing permissions`);
    if (/:\s*write\b/.test(top) || /write-all/.test(body)) errors.push(`${name}: write permissions belong on a job`);
    if (!/^concurrency:/m.test(top) || !/cancel-in-progress:/.test(top)) errors.push(`${name}: missing concurrency`);
    if (/^ {2}pull_request:/m.test(top) && /cancel-in-progress: false/.test(top)) errors.push(`${name}: pull request runs must cancel older runs`);
    const jobs = jobsOf(body);
    if (!jobs.length) errors.push(`${name}: no jobs`);
    for (const j of jobs) {
      if (!/^ {4}permissions:/m.test(j.body)) errors.push(`${name} ${j.id}: a job has no permissions`);
      if (!/^ {4}timeout-minutes: \d+/m.test(j.body)) errors.push(`${name} ${j.id}: a job has no timeout-minutes`);
      const linux = /^ {4}runs-on: ubuntu-latest/m.test(j.body) && !/^ {4}container:/m.test(j.body);
      if (linux && name !== 'scorecard.yml') {
        const allowed = allowedEndpoints(j.body);
        if (!allowed) errors.push(`${name} ${j.id}: missing harden-runner in block mode with allowed-endpoints`);
        else for (const e of allowed) if (!ENDPOINT.test(e)) errors.push(`${name} ${j.id}: invalid endpoint ${e}`);
      }
    }
  }
  for (const r of findActionRefs(root)) if (!r.pinned) errors.push(`${r.file}: action not SHA-pinned: ${r.spec}`);
  for (const [name, list] of Object.entries(CONTROLS)) {
    const body = read(name);
    if (!body) continue;
    for (const [needle, label] of list) if (!body.includes(needle)) errors.push(`${name} missing ${label}`);
  }
  if (!/cron: '\d+ \d+ \* \* \d'/.test(read('scorecard.yml'))) errors.push('scorecard.yml must run weekly');
  const automerge = read('dependabot-automerge.yml');
  if (automerge.includes('pull_request_target')) errors.push('automerge must not use pull_request_target');
  if (!automerge.includes('dependabot/fetch-metadata@')) errors.push('automerge missing fetch-metadata');
  if (!automerge.includes("github.event.pull_request.user.login == 'dependabot[bot]'")) errors.push('automerge must check pull_request.user.login, not github.actor');
  if (automerge.includes("github.actor == 'dependabot[bot]'")) errors.push('automerge github.actor check is spoofable');
  const reportOnly = read('report-only.yml');
  if (reportOnly.includes("--jq '")) errors.push('report-only.yml must not use single-quoted jq');
  if (/^ {2}pull_request/m.test(reportOnly)) errors.push('report-only.yml must not run on pull requests');

  const needHosts = (name, id, hosts) => {
    const job = jobsOf(read(name)).find(j => j.id === id);
    const allowed = job && allowedEndpoints(job.body);
    if (!allowed) return;
    for (const h of hosts) if (!allowed.includes(`${h}:443`)) errors.push(`${name} ${id}: allow ${h}:443 in allowed-endpoints`);
  };
  needHosts('report-only.yml', 'lighthouse', linkHosts(['README.md', ...markdownUnder(root, 'docs', true), ...markdownUnder(root, 'documents/evalsutra', false)].map(file).join('\n')));
  try {
    const tools = JSON.parse(file('data/compare.json') || '{"tools":[]}').tools ?? [];
    needHosts('refresh-data.yml', 'compare', [...new Set(tools.map(t => new URL(t.source).hostname))]);
  } catch { errors.push('data/compare.json is unreadable'); }

  const readme = file('README.md');
  if (!readme.includes('api.scorecard.dev/projects/github.com/shahvatsalofficial/evalsutra/badge')) errors.push('README missing Scorecard badge');
  if (!readme.includes('## How this repo protects itself')) errors.push('README missing protection section');
  if (!file('documents/evalsutra/10-ci-cd-and-release.md').includes('## How this repo protects itself')) errors.push('Pages CI page missing protection section');
  const ciDoc = file('docs/ci.md');
  for (const n of NEED) if (!ciDoc.includes(`| ${n} |`)) errors.push(`docs/ci.md missing ${n}`);
  let floor = {};
  try { floor = JSON.parse(file('.github/scorecard-floor.json') || '{}'); } catch { errors.push('scorecard-floor.json is not JSON'); }
  if (!(floor.target >= 8)) errors.push('Scorecard target must be 8 or more');
  if (!(floor.score >= 7.3)) errors.push('Scorecard floor must be 7.3 or more');
  const ruleset = file('.github/rulesets/main.json');
  for (const check of ['CI gate', 'Package smoke test', 'Workflow lint', 'Secret scan', 'Dependency review', 'OSV scan', 'CodeQL (javascript-typescript)', 'PR title lint']) if (!ruleset.includes(`"${check}"`)) errors.push(`ruleset missing required check ${check}`);
  return errors;
}

if (isMain(import.meta.url)) finishCheck('workflows', workflowChecks(rootFromEnv()));
