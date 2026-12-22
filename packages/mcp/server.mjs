#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Read-only MCP stdio server. No network. Rejects path escape and unknown tools.
import { evaluateSuite, readJson } from '../core/evaluate.mjs';
import { validateKind } from '../core/schema.mjs';
import { compareReports } from '../core/evaluate.mjs';
import { scanProject } from '../core/scan.mjs';
import { resolve } from 'node:path';

const TOOLS = ['validate', 'run', 'compare', 'scan', 'explain'];

function reply(id, result) {
  const body = JSON.stringify({ jsonrpc: '2.0', id, result });
  process.stdout.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
}

function fail(id, message) {
  const body = JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32000, message } });
  process.stdout.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
}

function safePath(p) {
  const raw = String(p ?? '');
  if (!raw) throw new Error('path required');
  if (raw.includes('\0') || raw.replaceAll('\\', '/').split('/').includes('..')) {
    throw new Error('path escape refused');
  }
  return resolve(raw);
}

export function handle(msg) {
  if (msg.method === 'initialize') return { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'evalsutra', version: '0.6.0' } };
  if (msg.method === 'tools/list') return { tools: TOOLS.map(name => ({ name, description: `read-only ${name}`, inputSchema: { type: 'object' } })) };
  if (msg.method === 'tools/call') {
    const name = msg.params?.name;
    const args = msg.params?.arguments ?? {};
    if (!TOOLS.includes(name)) throw new Error('unknown or poisoned tool refused');
    if (name === 'validate') return { content: [{ type: 'text', text: JSON.stringify(validateKind(args.kind ?? 'suite', readJson(safePath(args.path)))) }] };
    if (name === 'run') {
      const report = evaluateSuite(readJson(safePath(args.suite)), readJson(safePath(args.observations)));
      return { content: [{ type: 'text', text: JSON.stringify({ gate: report.releaseGate, digest: report.reportDigest ?? null }) }] };
    }
    if (name === 'compare') return { content: [{ type: 'text', text: JSON.stringify(compareReports(readJson(safePath(args.baseline)), readJson(safePath(args.candidate)))) }] };
    if (name === 'scan') return { content: [{ type: 'text', text: JSON.stringify(scanProject(safePath(args.path))) }] };
    if (name === 'explain') return { content: [{ type: 'text', text: 'EvalSutra grades recorded evidence. Missing proof is never a pass. GO_CANDIDATE is not deployment approval.' }] };
  }
  return {};
}

if (process.argv[1] && process.argv[1].endsWith('server.mjs')) {
  let buf = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => {
    buf += chunk;
    const idx = buf.indexOf('\r\n\r\n');
    if (idx < 0) return;
    const len = Number(/Content-Length: (\d+)/i.exec(buf)?.[1] ?? 0);
    const start = idx + 4;
    if (buf.length < start + len) return;
    const msg = JSON.parse(buf.slice(start, start + len));
    buf = buf.slice(start + len);
    try { reply(msg.id, handle(msg)); } catch (e) { fail(msg.id, e.message); }
  });
}
