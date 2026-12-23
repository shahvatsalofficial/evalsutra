import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, writeFileSync, rmSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { runAudit, auditMarkdown, auditHtml } from '../packages/audit/audit.mjs';
import { mdToHtml, buildDocs } from '../scripts/build-docs.mjs';

const root = resolve(import.meta.dirname, '..');
const copy = () => {
  const d = mkdtempSync(join(tmpdir(), 'es-audit-'));
  cpSync(root, d, { recursive: true, filter: s => !/[\\/](node_modules|\.git|artifacts|documents)([\\/]|$)/.test(s) });
  return d;
};

test('audit passes on the real tree', () => {
  const a = runAudit();
  assert.equal(a.verdict, 'PASS', JSON.stringify(a.checks.filter(c => c.status !== 'pass')));
  assert.equal(a.total, 29);
  assert.ok(a.knownAnswerCases >= 30);
});
test('audit has teeth: planted token fails S3', () => {
  const d = copy();
  writeFileSync(join(d, 'leak.txt'), 'token ghp_' + 'Z'.repeat(36));
  const a = runAudit({ root: d });
  assert.equal(a.verdict, 'FAIL');
  assert.equal(a.checks.find(c => c.id === 'S3').status, 'fail');
});
test('audit has teeth: removed skill fails K1', () => {
  const d = copy();
  rmSync(join(d, '.agents/skills/evalsutra-cost'), { recursive: true });
  assert.equal(runAudit({ root: d }).checks.find(c => c.id === 'K1').status, 'fail');
});
test('audit has teeth: banned API in source fails S4', () => {
  const d = copy();
  writeFileSync(join(d, 'packages/core/x.mjs'), "import 'node:" + "https';\n");
  assert.equal(runAudit({ root: d }).checks.find(c => c.id === 'S4').status, 'fail');
});
test('audit has teeth: added dependency fails S5', () => {
  const d = copy();
  const p = JSON.parse(readFileSync(join(d, 'package.json'), 'utf8'));
  p.dependencies = { left: '1.0.0' };
  writeFileSync(join(d, 'package.json'), JSON.stringify(p));
  assert.equal(runAudit({ root: d }).checks.find(c => c.id === 'S5').status, 'fail');
});
test('audit reports render, escape and list every check', () => {
  const a = runAudit();
  a.checks[0].evidence = '<script>alert(1)</script>';
  const html = auditHtml(a), md = auditMarkdown(a);
  assert.ok(!html.includes('<script>alert'));
  for (const c of a.checks) { assert.ok(html.includes(`>${c.id}<`)); assert.ok(md.includes(`| ${c.id} |`)); }
});
test('CLI audit writes md, html, json', () => {
  const out = mkdtempSync(join(tmpdir(), 'es-'));
  const p = spawnSync(process.execPath, [join(root, 'packages/cli/evalsutra.mjs'), 'audit', '--out', out], { encoding: 'utf8' });
  assert.equal(p.status, 0, p.stderr);
  for (const f of ['audit-report.md', 'audit-report.html', 'audit-report.json']) assert.ok(existsSync(join(out, f)), f);
});

// ---- docs ----
test('markdown converter escapes html and blocks javascript links', () => {
  const { html } = mdToHtml('# T\n\n<script>x</script> [a](javascript:alert(1)) [b](x.md#y) `<i>`');
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('javascript:'));
  assert.ok(html.includes('href="x.html#y"'));
  assert.ok(html.includes('<code>&lt;i&gt;</code>'));
});
test('docs: committed HTML matches Markdown', () => {
  const built = buildDocs();
  for (const [name, html] of Object.entries(built)) {
    const p = join(root, 'documents/evalsutra/html', name);
    assert.ok(existsSync(p), `${name} missing; run node scripts/build-docs.mjs`);
    assert.equal(readFileSync(p, 'utf8').replace(/\r\n/g, '\n'), html, `${name} stale; run node scripts/build-docs.mjs`);
  }
});
test('docs: every relative link and anchor resolves', () => {
  const dir = join(root, 'documents/evalsutra');
  const mds = readdirSync(dir).filter(f => f.endsWith('.md'));
  for (const f of mds) {
    const md = readFileSync(join(dir, f), 'utf8');
    for (const m of md.matchAll(/\]\(([^)\s]+)\)/g)) {
      const href = m[1];
      if (/^(https?:|mailto:)/.test(href)) continue;
      const [file, frag] = href.split('#');
      const target = file ? join(dir, file) : join(dir, f);
      const htmlAsset = file ? join(dir, 'html', file) : '';
      assert.ok(existsSync(target) || (htmlAsset && existsSync(htmlAsset)), `${f}: broken link ${href}`);
      if (frag && target.endsWith('.md')) {
        const ids = [...readFileSync(target, 'utf8').matchAll(/^#{1,4}\s+(.*)$/gm)].map(h => h[1].toLowerCase().replace(/[`*_]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
        assert.ok(ids.includes(frag), `${f}: missing anchor ${href}`);
      }
    }
  }
});

test('demo command works from any working directory and honors --bad', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'es-cwd-'));
  const cli = join(root, 'packages/cli/evalsutra.mjs');
  const ok = spawnSync(process.execPath, [cli, 'demo'], { encoding: 'utf8', cwd });
  assert.equal(ok.status, 0, ok.stderr);
  assert.ok(existsSync(join(cwd, 'artifacts/demo/report.html')));
  assert.equal(spawnSync(process.execPath, [cli, 'demo', '--bad', '--out', join(cwd, 'b')], { encoding: 'utf8', cwd }).status, 2);
});
test('package.json files list ships everything the audit requires', () => {
  const files = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).files;
  for (const f of ['LICENSE', 'NOTICE', 'THIRD_PARTY_NOTICES.md', 'SECURITY.md', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'CHANGELOG.md', 'suites', 'examples', 'skills', '.agents', 'packages']) assert.ok(files.includes(f), f);
});

test('site: light is the default and dark is opt-in', () => {
  for (const [name, html] of Object.entries(buildDocs())) {
    assert.ok(html.includes('<html lang="en" data-theme="light">'), name);
    assert.ok(html.includes('id="theme-btn"') && html.includes('id="menu-btn"'), name);
    assert.ok(!html.includes('<!--@'), `${name}: unrendered directive`);
  }
});
test('site: every internal href and anchor in built pages resolves', () => {
  const dir = join(root, 'documents/evalsutra/html');
  const built = buildDocs();
  for (const [name, html] of Object.entries(built)) {
    for (const [, href] of html.matchAll(/<a [^>]*href="([^"]+)"/g)) {
      if (/^(https?:|mailto:)/.test(href)) continue;
      const [file, frag] = href.split('#');
      if (file.startsWith('../evidence/')) continue; // generated by build-evidence; checked from Markdown above
      if (file === 'verify.html' || file === 'review.html') { assert.ok(existsSync(join(dir, file)), href); continue; }
      const page = file || name;
      if (file && !built[page]) {
        assert.ok(existsSync(join(dir, file)), `${name}: broken page link ${href} (${dir})`);
        continue;
      }
      assert.ok(built[page], `${name}: broken page link ${href} (${dir})`);
      if (frag) assert.ok(built[page].includes(`id="${frag}"`), `${name}: missing anchor ${href}`);
    }
  }
});
