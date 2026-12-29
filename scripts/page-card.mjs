// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Deterministic 1200x630 PNG share card for one page. Indexed colour, no dependencies.
import { deflateSync, inflateSync } from 'node:zlib';
import { FONT } from './demo-gif.mjs';

const W = 1200, H = 630;
const PALETTE = [[21, 15, 5], [253, 249, 239], [245, 176, 40], [191, 178, 150]];

function wrap(text, max) {
  const lines = [];
  let cur = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (cur && (cur.length + 1 + word.length) > max) { lines.push(cur); cur = word; } else cur = cur ? `${cur} ${word}` : word;
  }
  if (cur) lines.push(cur);
  return lines;
}

function draw(px, text, x0, y0, s, color) {
  [...text.toUpperCase()].forEach((ch, i) => {
    const g = FONT[ch] || FONT[' '];
    for (let gy = 0; gy < 7; gy++) {
      const bits = parseInt(g.slice(gy * 2, gy * 2 + 2), 16);
      for (let gx = 0; gx < 5; gx++) {
        if (!(bits & (16 >> gx))) continue;
        for (let sy = 0; sy < s; sy++) {
          const x = x0 + i * 6 * s + gx * s, y = y0 + gy * s + sy;
          if (x + s <= W && y < H) px.fill(color, y * W + x, y * W + x + s);
        }
      }
    }
  });
}

export function cardPixels(title) {
  const px = new Uint8Array(W * H);
  px.fill(2, 0, W * 16);
  draw(px, 'EvalSutra AI', 80, 80, 5, 2);
  wrap(title.replace(/[’]/g, "'").replace(/[–—]/g, '-'), 24).slice(0, 4).forEach((line, i) => draw(px, line, 80, 190 + i * 80, 7, 1));
  draw(px, 'Offline AI agent evaluation', 80, 550, 4, 3);
  return px;
}

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xFFFFFFFF; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
}

export function cardPng(title) {
  const px = cardPixels(title);
  const raw = Buffer.alloc((W + 1) * H);
  for (let y = 0; y < H; y++) raw.set(px.subarray(y * W, y * W + W), y * (W + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 3;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', Buffer.from(PALETTE.flat())), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// Compare decoded pixels so a different zlib build cannot report false drift.
export function cardMatches(buf, title) {
  if (buf.length < 33 || buf.readUInt32BE(16) !== W || buf.readUInt32BE(20) !== H) return false;
  let at = 8;
  const parts = [];
  while (at + 8 <= buf.length) {
    const len = buf.readUInt32BE(at), type = buf.toString('ascii', at + 4, at + 8);
    if (type === 'IDAT') parts.push(buf.subarray(at + 8, at + 8 + len));
    at += 12 + len;
  }
  let raw;
  try { raw = inflateSync(Buffer.concat(parts)); } catch { return false; }
  if (raw.length !== (W + 1) * H) return false;
  const px = cardPixels(title);
  for (let y = 0; y < H; y++) {
    if (raw[y * (W + 1)] !== 0) return false;
    if (Buffer.compare(raw.subarray(y * (W + 1) + 1, (y + 1) * (W + 1)), Buffer.from(px.buffer, y * W, W)) !== 0) return false;
  }
  return true;
}
