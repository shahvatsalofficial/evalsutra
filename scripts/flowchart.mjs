// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// A small Mermaid flowchart subset: write it, parse it back, and draw it as a themeable SVG.
import { xml } from './gen-lib.mjs';

export function toMermaid({ dir = 'TB', nodes = [], groups = [], edges = [] }) {
  const node = n => `${n.id}["${n.label}"]`;
  const lines = [`flowchart ${dir}`];
  for (const n of nodes) lines.push(`  ${node(n)}`);
  for (const g of groups) {
    lines.push(`  subgraph ${g.id}["${g.label}"]`, ...g.nodes.map(n => `    ${node(n)}`), '  end');
  }
  for (const e of edges) lines.push(`  ${e.from} ${e.dashed ? '-.->' : '-->'}${e.label ? `|"${e.label}"|` : ''} ${e.to}`);
  return `${lines.join('\n')}\n`;
}

export function parseMermaid(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('%%'));
  const head = /^flowchart (TB|LR)$/.exec(lines[0] || '');
  if (!head) throw new Error('flowchart must start with flowchart TB or LR');
  const chart = { dir: head[1], nodes: [], groups: [], edges: [] };
  const ids = new Set();
  let group = null;
  const add = id => { if (ids.has(id)) throw new Error(`duplicate node ${id}`); ids.add(id); };
  for (const l of lines.slice(1)) {
    let m;
    if ((m = /^subgraph (\w+)\["([^"]+)"\]$/.exec(l))) {
      if (group) throw new Error('nested subgraph');
      add(m[1]);
      group = { id: m[1], label: m[2], nodes: [] };
      chart.groups.push(group);
    } else if (l === 'end') {
      if (!group) throw new Error('end without subgraph');
      group = null;
    } else if ((m = /^(\w+)\["([^"]+)"\]$/.exec(l))) {
      add(m[1]);
      (group ? group.nodes : chart.nodes).push({ id: m[1], label: m[2] });
    } else if ((m = /^(\w+) (-->|-\.->)(?:\|"([^"]+)"\|)? (\w+)$/.exec(l))) {
      chart.edges.push({ from: m[1], to: m[4], dashed: m[2] === '-.->', label: m[3] || '' });
    } else throw new Error(`unsupported flowchart line: ${l}`);
  }
  if (group) throw new Error('subgraph not closed');
  for (const e of chart.edges) for (const id of [e.from, e.to]) if (!ids.has(id)) throw new Error(`edge uses unknown node ${id}`);
  return chart;
}

function wrap(text, max) {
  const out = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    if (cur && cur.length + 1 + w.length > max) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  return out;
}

// Draw a chart. Groups become one box that lists their members.
export function toSvg(chart, { id, title, desc = '', dir = chart.dir, standalone = false, stack = false }) {
  const owner = new Map();
  const boxes = [];
  for (const n of chart.nodes) { owner.set(n.id, n.id); boxes.push({ id: n.id, lines: wrap(n.label, 26), members: [] }); }
  for (const g of chart.groups) {
    owner.set(g.id, g.id);
    for (const n of g.nodes) owner.set(n.id, g.id);
    boxes.push({ id: g.id, lines: wrap(g.label, 26), members: g.nodes.map(n => n.label) });
  }
  const edges = [];
  const seen = new Set();
  for (const e of chart.edges) {
    const from = owner.get(e.from), to = owner.get(e.to);
    const key = `${from}>${to}`;
    if (from === to || seen.has(key)) continue;
    seen.add(key);
    edges.push({ ...e, from, to });
  }
  const rank = new Map(boxes.map(b => [b.id, 0]));
  for (let pass = 0; pass < boxes.length; pass++) {
    for (const e of edges) {
      const next = rank.get(e.from) + 1;
      if (next > rank.get(e.to) && next < boxes.length) rank.set(e.to, next);
    }
  }
  for (const b of boxes) {
    if (edges.some(e => e.to === b.id)) continue;
    const kids = edges.filter(e => e.from === b.id).map(e => rank.get(e.to));
    if (kids.length) rank.set(b.id, Math.max(0, Math.min(...kids) - 1));
  }
  const layers = [];
  for (const b of boxes) (layers[rank.get(b.id)] ||= []).push(b);
  const BW = 220, GAP = 28, LGAP = 64, PAD = 16;
  for (const b of boxes) {
    b.memberLines = [];
    for (const m of b.members) {
      const last = b.memberLines.at(-1);
      if (last && last.length + m.length + 2 <= 30) b.memberLines[b.memberLines.length - 1] = `${last}, ${m}`;
      else b.memberLines.push(m);
    }
    b.h = 24 + b.lines.length * 18 + b.memberLines.length * 15;
  }
  const flat = layers.filter(Boolean).flat();
  const ordered = [];
  const walk = b => {
    if (ordered.includes(b)) return;
    if (edges.some(e => e.to === b.id && !ordered.some(o => o.id === e.from) && rank.get(e.from) < rank.get(b.id))) return;
    ordered.push(b);
    for (const e of edges) if (e.from === b.id) walk(flat.find(x => x.id === e.to));
  };
  for (const b of flat) walk(b);
  for (const b of flat) if (!ordered.includes(b)) ordered.push(b);
  const rows = stack ? ordered.map(b => [b]) : layers.filter(Boolean);
  const index = new Map(rows.flatMap((row, i) => row.map(b => [b.id, i])));
  const skips = stack ? edges.filter(e => index.get(e.to) - index.get(e.from) !== 1) : [];
  const lane = new Map(skips.map((e, i) => [e, PAD + BW + 14 + (i % 6) * 8]));
  let main = PAD, cross = 0;
  for (const row of rows) {
    const depth = dir === 'TB' ? Math.max(...row.map(b => b.h)) : BW;
    let c = PAD;
    for (const b of row) {
      if (dir === 'TB') { b.x = c; b.y = main; c += BW + GAP; } else { b.x = main; b.y = c; c += b.h + GAP; }
    }
    cross = Math.max(cross, c - GAP + PAD);
    main += depth + (stack ? 36 : LGAP);
  }
  main += PAD - (stack ? 36 : LGAP);
  for (const row of rows) {
    const last = row.at(-1);
    const used = dir === 'TB' ? last.x + BW + PAD : last.y + last.h + PAD;
    const shift = Math.round((cross - used) / 2);
    for (const b of row) if (dir === 'TB') b.x += shift; else b.y += shift;
  }
  if (skips.length) cross += 14 + Math.min(skips.length, 6) * 8;
  const W = dir === 'TB' ? cross : main, H = dir === 'TB' ? main : cross;
  const byId = new Map(boxes.map(b => [b.id, b]));
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" class="flow-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="${id}-t${desc ? ` ${id}-d` : ''}"><title id="${id}-t">${xml(title)}</title>${desc ? `<desc id="${id}-d">${xml(desc)}</desc>` : ''}`];
  if (standalone) parts.push('<style>.fb{fill:#FFFFFF;stroke:#8A5300;stroke-width:1.5}.ft{fill:#1D1608;font:600 14px system-ui,sans-serif}.fm{fill:#6B5A3A;font:11px ui-monospace,monospace}.fe{fill:none;stroke:#6B5A3A;stroke-width:1.5}.fd{stroke-dasharray:5 4}.fl{fill:#6B5A3A;font:11px system-ui,sans-serif}.fa{fill:#6B5A3A}@media (prefers-color-scheme:dark){.fb{fill:#201607;stroke:#FFC94D}.ft{fill:#F8F0DD}.fm,.fl{fill:#C4B48A}.fe{stroke:#C4B48A}.fa{fill:#C4B48A}}</style>');
  parts.push(`<defs><marker id="${id}-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="fa" d="M0 0L10 5L0 10z"/></marker></defs>`);
  for (const e of edges) {
    const a = byId.get(e.from), b = byId.get(e.to);
    if (lane.has(e)) {
      const lx = lane.get(e), sy = a.y + a.h / 2, ty = b.y + b.h / 2 + 6;
      parts.push(`<path class="fe${e.dashed ? ' fd' : ''}" d="M${a.x + BW} ${sy}H${lx}V${ty}H${b.x + BW}" marker-end="url(#${id}-a)"/>`);
      continue;
    }
    const [x1, y1, x2, y2] = dir === 'TB' ? [a.x + BW / 2, a.y + a.h, b.x + BW / 2, b.y] : [a.x + BW, a.y + a.h / 2, b.x, b.y + b.h / 2];
    const d = dir === 'TB' ? `M${x1} ${y1}C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}` : `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`;
    parts.push(`<path class="fe${e.dashed ? ' fd' : ''}" d="${d}" marker-end="url(#${id}-a)"/>`);
    if (e.label) parts.push(`<text class="fl" x="${(x1 + x2) / 2 + 6}" y="${(y1 + y2) / 2}">${xml(e.label)}</text>`);
  }
  for (const b of boxes) {
    parts.push(`<rect class="fb" x="${b.x}" y="${b.y}" width="${BW}" height="${b.h}" rx="10"/>`);
    let y = b.y + 26;
    for (const l of b.lines) { parts.push(`<text class="ft" x="${b.x + 12}" y="${y}">${xml(l)}</text>`); y += 18; }
    for (const l of b.memberLines) { parts.push(`<text class="fm" x="${b.x + 12}" y="${y - 2}">${xml(l)}</text>`); y += 15; }
  }
  parts.push('</svg>');
  return parts.join('');
}

export function chartText(chart) {
  const label = new Map();
  for (const n of chart.nodes) label.set(n.id, n.label);
  for (const g of chart.groups) { label.set(g.id, g.label); for (const n of g.nodes) label.set(n.id, n.label); }
  return chart.edges.map(e => `${label.get(e.from)} ${e.dashed ? 'optionally leads to' : 'leads to'} ${label.get(e.to)}${e.label ? ` (${e.label})` : ''}`);
}

// Zoomable figure with a desktop and a phone layout and a text version.
export function figure(chart, { id, title, caption, desc = '' }) {
  const desktop = toSvg(chart, { id: `${id}-h`, title, desc, dir: chart.dir });
  const phone = toSvg(chart, { id: `${id}-v`, title, desc, dir: 'TB', stack: true });
  const list = desc ? 'ol' : 'ul';
  return `<figure class="dia flow" data-flow="${id}"><div class="zoom" role="group" aria-label="Zoom ${xml(title)}"><button type="button" data-zoom="-1" aria-label="Zoom out">−</button><button type="button" data-zoom="0" aria-label="Reset zoom">Fit</button><button type="button" data-zoom="1" aria-label="Zoom in">+</button></div><div class="flow-view" tabindex="0" role="region" aria-label="${xml(title)} diagram"><div class="dia-h">${desktop}</div><div class="dia-v">${phone}</div></div><figcaption>${xml(caption)}</figcaption><details><summary>Text version</summary><${list}>${chartText(chart).map(t => `<li>${xml(t)}</li>`).join('')}</${list}></details></figure>`;
}
