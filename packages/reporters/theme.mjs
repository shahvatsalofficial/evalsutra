// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const BRAND = join(dirname(fileURLToPath(import.meta.url)), '../../assets/brand/svg');
const dataUri = file => `data:image/svg+xml;base64,${readFileSync(join(BRAND, file)).toString('base64')}`;
const MARK = dataUri('logo-mark.svg');
const MARK_MONO = dataUri('logo-mark-mono.svg');
const FAVICON = dataUri('favicon.svg');

// One accessible design system shared by reports, audit and docs. Status is always text + symbol, never color alone.
export const CSS = `
:root{color-scheme:light;--bg:#FDF9EF;--surface:#FFFFFF;--ink:#1D1608;--muted:#6B5A3A;--line:#EADFC4;--brand:#8A5300;--brand-ink:#FFFFFF;--ok:#0b6b3a;--ok-bg:#e3f6ea;--bad:#a4161a;--bad-bg:#fde8e8;--warn:#8A5300;--warn-bg:#FFE6A3;--info:#8A5300;--info-bg:#F8F0DD;--code:#F8F0DD;--radius:14px;--shadow:0 1px 2px rgba(29,22,8,.06),0 8px 24px rgba(138,83,0,.08)}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
a{color:var(--brand)}a:hover{text-decoration-thickness:2px}
:focus-visible{outline:3px solid var(--brand);outline-offset:2px;border-radius:4px}
.skip{position:absolute;left:-999px;top:0;background:var(--brand);color:var(--brand-ink);padding:.6rem 1rem;z-index:9}.skip:focus{left:0}
header.site{border-bottom:1px solid var(--line);background:var(--surface);position:sticky;top:0;z-index:5}
header.site div{max-width:72rem;margin:auto;padding:.7rem 1.25rem;display:flex;gap:1rem;align-items:center;flex-wrap:wrap}
header.site strong{font-size:1.05rem;letter-spacing:.2px}header.site nav{display:flex;gap:.25rem 1rem;flex-wrap:wrap;margin-left:auto}header.site nav a{text-decoration:none;color:var(--muted);font-size:.92rem;padding:.2rem .1rem}header.site nav a[aria-current=page],header.site nav a:hover{color:var(--ink);box-shadow:0 2px 0 var(--brand)}
main{max-width:72rem;margin:0 auto;padding:2rem 1.25rem 4rem}
.hero{background:linear-gradient(135deg,var(--brand),#B56C00 60%,#8A5300);color:#fff;border-radius:calc(var(--radius) + 6px);padding:2.4rem 2rem;box-shadow:var(--shadow);margin-bottom:2rem}
.hero h1{margin:.1rem 0 .4rem;font-size:clamp(1.7rem,4vw,2.6rem);line-height:1.15}.hero p{margin:.2rem 0;max-width:46rem;opacity:.95}
.hero .tag{font-weight:600;letter-spacing:.3px}
h1,h2,h3{line-height:1.25}h2{margin-top:2.4rem;padding-bottom:.35rem;border-bottom:1px solid var(--line)}h3{margin-top:1.6rem}
.grid{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(15rem,1fr));margin:1rem 0}
.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:1.1rem 1.2rem;box-shadow:var(--shadow)}
.card h3{margin:.1rem 0 .4rem;font-size:1.05rem}.card p{margin:.3rem 0;color:var(--muted)}
.stat{font-size:2rem;font-weight:700;line-height:1.1}.stat small{display:block;font-size:.8rem;font-weight:500;color:var(--muted);margin-top:.3rem}
table{border-collapse:collapse;width:100%;background:var(--surface);border:1px solid var(--line);border-radius:10px;overflow:hidden;font-size:.95rem}
caption{text-align:left;padding:.5rem 0;color:var(--muted);font-size:.9rem}
th,td{padding:.55rem .75rem;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}thead th{background:var(--code);font-size:.85rem;text-transform:uppercase;letter-spacing:.4px}tbody tr:last-child td,tbody tr:last-child th{border-bottom:0}
.tablewrap{overflow-x:auto;margin:1rem 0}
code,pre{font:.9em/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}code{background:var(--code);padding:.1rem .35rem;border-radius:5px}
pre{background:var(--code);padding:1rem;border-radius:10px;overflow-x:auto;border:1px solid var(--line)}pre code{background:none;padding:0}
blockquote{margin:1rem 0;padding:.6rem 1rem;border-left:4px solid var(--brand);background:var(--info-bg);border-radius:0 10px 10px 0}
.chart{margin:1rem 0}.stack{display:flex;min-height:2rem;border:1px solid var(--line);border-radius:10px;overflow:hidden}.stack .seg{display:flex;align-items:center;justify-content:center;font-size:.75rem;font-weight:700;color:#fff;min-width:0;overflow:hidden}.stack .pass{background:#0b6b3a}.stack .fail{background:#a4161a}.stack .inconclusive{background:#8A5300;color:#fff}
.case-detail{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:.6rem 1rem;margin:.5rem 0}
.badge{display:inline-flex;align-items:center;gap:.3rem;padding:.12rem .6rem;border-radius:999px;font-size:.82rem;font-weight:600;border:1px solid currentColor;white-space:nowrap}
.b-pass,.b-go_candidate{color:var(--ok);background:var(--ok-bg)}.b-fail,.b-no_go{color:var(--bad);background:var(--bad-bg)}.b-inconclusive,.b-review,.b-error,.b-not_supported,.b-skipped{color:var(--warn);background:var(--warn-bg)}.b-info{color:var(--info);background:var(--info-bg)}
header.site img.logo-mark{width:32px;height:32px;display:block}header.site img.logo-print{display:none}
footer{max-width:72rem;margin:0 auto;padding:1.5rem 1.25rem 3rem;color:var(--muted);font-size:.88rem;border-top:1px solid var(--line)}
.toc{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:1rem 1.3rem;margin:1rem 0}.toc ul{margin:.3rem 0;padding-left:1.2rem}
@media (max-width:40rem){header.site nav{margin-left:0}.hero{padding:1.5rem 1.1rem}}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;--bg:#150F05;--surface:#201607;--ink:#F8F0DD;--muted:#C4B48A;--line:#3A2C12;--brand:#FFC94D;--brand-ink:#150F05;--ok:#4cd18a;--ok-bg:#0f2b1e;--bad:#ff8a80;--bad-bg:#341816;--warn:#FFC94D;--warn-bg:#3A2C12;--info:#FFC94D;--info-bg:#201607;--code:#201607}}
@media print{header.site,.skip{display:none}body{background:#fff;color:#000}.card,table,.case-detail{box-shadow:none;break-inside:avoid}a{color:#000}.tablewrap{overflow:visible}details{display:block}details > *{display:block}header.site{display:block}header.site img.logo-mark{display:none}header.site img.logo-print{display:block;width:32px;height:32px;filter:grayscale(1)}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;

const ICON = { pass: '✔', fail: '✖', inconclusive: '?', error: '!', skipped: '–', not_supported: '–', go_candidate: '✔', no_go: '✖', review: '?' };
export const badge = status => `<span class="badge b-${esc(String(status).toLowerCase())}"><span aria-hidden="true">${ICON[String(status).toLowerCase()] ?? '•'}</span> ${esc(String(status).toUpperCase())}</span>`;

export function page({ title, description, body, nav = '', lang = 'en', canonical = '' }) {
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description ?? '')}"><meta name="author" content="Vatsal Shah"><meta name="color-scheme" content="light dark"><link rel="icon" type="image/svg+xml" href="${FAVICON}"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description ?? '')}"><meta property="og:type" content="website">
<style>${CSS}</style></head><body><a class="skip" href="#main">Skip to content</a>
<header class="site"><div><img class="logo-mark" src="${MARK}" width="32" height="32" alt="EvalSutra AI"><img class="logo-print" src="${MARK_MONO}" width="32" height="32" alt=""><strong>EvalSutra AI</strong>${nav}</div></header>
<main id="main">${body}</main>
<footer>EvalSutra AI · Created by Vatsal Shah · Apache-2.0 · Generated offline; no scripts, no trackers, no network calls. Threat model: documents/evalsutra/16-threat-model.md</footer></body></html>
`;
}
