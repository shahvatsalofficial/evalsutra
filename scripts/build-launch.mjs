#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// OSC-76: share cards, launch kit, listings, trending watchlist, demo GIF and growth page from data files.
import { ASSERTION_TYPES } from '../packages/core/evaluate.mjs';
import { buildDemoGif } from './demo-gif.mjs';
import { REPO_ROOT, readText, readJsonFile, replaceBlock, runGenerator, isMain, xml } from './gen-lib.mjs';

export const REPORT_TYPES = [
  ['json', 'JSON report', 'Machine-readable verdicts and evidence'],
  ['markdown', 'Markdown report', 'Readable summary for pull requests'],
  ['html', 'HTML report', 'Accessible report with charts and no scripts'],
  ['junit', 'JUnit report', 'Results your CI test view understands']
];

export function launchFacts(root = REPO_ROOT) {
  const bench = readJsonFile(root, 'benchmarks/results.json');
  const pkg = readJsonFile(root, 'package.json');
  return { cases: bench.cases, correct: bench.correct, falsePass: bench.falsePass, falseFail: bench.falseFail, assertions: ASSERTION_TYPES.length, version: pkg.version, date: bench.date };
}

export function fill(text, facts) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in facts)) throw new Error(`unknown launch fact ${k}`);
    return String(facts[k]);
  });
}

export function shareCard({ title, subtitle, facts }) {
  const stat = (x, n, label) => `<text x="${x}" y="470" font-size="64" font-weight="700" fill="#F5B028">${xml(n)}</text><text x="${x}" y="510" font-size="24" fill="#FDF9EF">${xml(label)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="t d">
<title id="t">${xml(title)}</title>
<desc id="d">${xml(subtitle)}. ${facts.correct} of ${facts.cases} known-answer cases correct, ${facts.falsePass} false passes.</desc>
<rect width="1200" height="630" fill="#150F05"/>
<rect x="0" y="0" width="1200" height="14" fill="#F5B028"/>
<g font-family="Segoe UI, Helvetica, Arial, sans-serif">
<text x="80" y="110" font-size="32" font-weight="700" fill="#F5B028">EvalSutra AI</text>
<text x="80" y="230" font-size="64" font-weight="700" fill="#FDF9EF">${xml(title)}</text>
<text x="80" y="300" font-size="30" fill="#E8DCC0">${xml(subtitle)}</text>
${stat(80, `${facts.correct}/${facts.cases}`, 'known-answer cases right')}
${stat(520, facts.falsePass, 'false passes')}
${stat(800, facts.falseFail, 'false fails')}
<text x="80" y="585" font-size="22" fill="#BFB296">Source: benchmarks/results.json, ${xml(facts.date)}. Synthetic cases.</text>
</g>
</svg>
`;
}

export function renderPost(post, facts) {
  return `# ${post.channel}\n\nCommunity rules: ${post.rules}\n\n${post.ruleNote}\n\n## Title\n\n${fill(post.title, facts)}\n\n## Body\n\n${fill(post.body, facts)}\n`;
}

export function buildLaunch(root = REPO_ROOT) {
  const facts = launchFacts(root);
  const launch = readJsonFile(root, 'data/launch.json');
  const trending = readJsonFile(root, 'data/trending.json');
  const growth = readJsonFile(root, 'data/growth.json');
  const out = {};

  const cards = [['release', `Release ${facts.version}`, 'Offline, keyless evaluation of AI agents'], ...REPORT_TYPES];
  for (const [id, title, subtitle] of cards) out[`docs/brand/cards/${id}.svg`] = shareCard({ title, subtitle, facts });

  out['docs/launch/README.md'] = [
    '# Launch kit', '',
    'Generated from `data/launch.json` by `scripts/build-launch.mjs`. Numbers come from `benchmarks/results.json` and the code.', '',
    '## Ethics', '',
    ...launch.ethics.map(e => `- ${e}`), '',
    '## Posts', '',
    ...launch.posts.map(p => `- [${p.channel}](${p.id}.md)`), '',
    'Listings are not submitted by this repository. Status lives in [listings.md](listings.md).', ''
  ].join('\n');
  for (const p of launch.posts) out[`docs/launch/${p.id}.md`] = renderPost(p, facts);

  out['docs/launch/listings.md'] = [
    '# Listings', '',
    'Generated from `data/launch.json`. A listing is `listed` only with a public proof URL.', '',
    '| Place | Kind | Status | Proof |', '|---|---|---|---|',
    ...launch.listings.map(l => `| [${l.place}](${l.url}) | ${l.kind} | ${l.status} | ${l.proof || 'none yet'} |`), '',
    '## Awesome-list pull request text', '',
    'Title: Add EvalSutra AI', '',
    '```markdown', `- [EvalSutra AI](https://github.com/shahvatsalofficial/evalsutra) - ${launch.listingText.split(' - ')[1]}`, '```', '',
    'Body: I maintain EvalSutra AI, an Apache-2.0 command line tool for evaluating recorded AI agent runs. I followed the contribution guide of this list. Happy to change the wording or the section.', ''
  ].join('\n');

  out['docs/trending.md'] = [
    '# Trending watchlist', '',
    `Topics in this tool's area. Refreshed ${trending.refreshed} from \`data/trending.json\`. Each item has an answer page and a post idea. Activity is the number of public GitHub issues whose title matches the topic phrase, opened in the 30 days before the refresh.`, '',
    ...trending.topics.map((t, i) => `${i + 1}. ${t.topic}. Activity: ${t.activity ?? 'not measured'}. Answer page: [${t.page}](../documents/evalsutra/${t.page}). Post idea: ${t.idea}.`), ''
  ].join('\n');

  const n = v => (v === null || v === undefined ? 'not available' : String(v));
  const seo = readJsonFile(root, 'data/seo.json');
  out['documents/evalsutra/26-launch-and-growth.md'] = [
    '# Launch and growth', '',
    'Public growth numbers, share cards and the optional Checked with EvalSutra badge. This site has no tracking.', '',
    '## Growth', '',
    'Counts come from `data/growth.json`, refreshed weekly from the GitHub and npm APIs.', '',
    '<!--@growth-->', '',
    '| Date | Stars | Forks | Clones (14 days) | npm downloads (7 days) |', '|---|---|---|---|---|',
    ...growth.snapshots.map(s => `| ${s.date} | ${n(s.stars)} | ${n(s.forks)} | ${n(s.clones)} | ${n(s.downloads)} |`), '',
    '## Share cards', '',
    `One card for the release and one for each report type. Each shows ${facts.correct} of ${facts.cases} known-answer cases from \`benchmarks/results.json\`.`, '',
    ...cards.map(([id, title]) => `- [${title} card](assets/cards/${id}.svg)`), '',
    '## Checked with EvalSutra badge', '',
    'Off by default. Plain text, no link, no tracking and no network call.', '',
    '```bash', 'evalsutra report --in artifacts/run/report.json --format badge', 'evalsutra report --in artifacts/run/report.json --format md --badge', '```', '',
    '## Search and sharing', '',
    `Every page has its own title, description, canonical URL and 1200 by 630 share image. Structured data repeats the text you can read on the page. Each page stays under ${Math.round(seo.maxPageBytes / 1024)} KB without images.`, '',
    ...Object.values(seo.cleanUrls).map(clean => `- [${seo.site}${clean}](${seo.site}${clean})`), '',
    `The [sitemap](${seo.site}sitemap.xml) lists every page. After each deploy an IndexNow ping tells search engines that pages changed. Settings live in \`data/seo.json\`.`, '',
    `Sutra family: ${seo.family.map(f => `[${f.name}](${f.url})`).join(', ')}.`, '',
    '## Watchlist', '',
    ...trending.topics.map(t => `- [${t.topic}](${t.page})`), ''
  ].join('\n');

  const gif = buildDemoGif(root);
  out['docs/brand/demo.gif'] = gif;
  out['documents/evalsutra/html/assets/demo.gif'] = gif;
  for (const [id] of cards) out[`documents/evalsutra/html/assets/cards/${id}.svg`] = out[`docs/brand/cards/${id}.svg`];

  const readme = readText(root, 'README.md');
  out['README.md'] = replaceBlock(readme, 'first-success', [
    '## First success in 60 seconds', '',
    '1. Install Node.js 22 or newer.',
    '2. Run `npx evalsutra demo --bad`.',
    '3. Open `artifacts/demo/report.html` and read why the gate is `NO_GO`.', '',
    '![Terminal demo: npx evalsutra demo --bad shows a NO_GO gate and each case result](docs/brand/demo.gif)', '',
    'Optional plain-text badge for your own README: `evalsutra report --in artifacts/demo/report.json --format badge`. Growth numbers and share cards: [Launch and growth](documents/evalsutra/26-launch-and-growth.md).'
  ].join('\n'), { before: '## 30-second demo' });
  return out;
}

if (isMain(import.meta.url)) runGenerator('build-launch', buildLaunch());
