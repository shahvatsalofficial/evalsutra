// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { readFileSync } from 'node:fs';

const SOURCES = ['otlp', 'promptfoo', 'inspect', 'claude', 'codex', 'mcp-inspector', 'deepeval', 'ragas'];

export const IMPORT_SOURCES = SOURCES;

function quarantine(obj, known) {
  const extra = {};
  for (const [k, v] of Object.entries(obj ?? {})) if (!known.includes(k)) extra[k] = v;
  return extra;
}

export function importTrace(source, path) {
  if (!SOURCES.includes(source)) throw new Error(`unknown import source ${source}`);
  const raw = readFileSync(path, 'utf8');
  let output = '';
  let toolCalls = [];
  let parsed = {};
  if (source === 'claude' || source === 'codex') {
    for (const line of raw.split(/\r?\n/).filter(Boolean)) {
      const row = JSON.parse(line);
      if (row.text) output = row.text;
      if (row.name) toolCalls.push(row.name);
    }
    parsed = { lines: raw.split(/\r?\n/).filter(Boolean).length };
  } else {
    parsed = JSON.parse(raw);
    output = parsed.output ?? parsed.results?.[0]?.response?.output ?? parsed.samples?.[0]?.output ?? '';
    toolCalls = parsed.toolCalls ?? [];
    if (source === 'mcp-inspector') toolCalls = (parsed.logs ?? []).map(l => l.name).filter(Boolean);
  }
  return {
    schemaVersion: 1,
    sourceType: 'imported_trace',
    sourceTool: source,
    importedAt: new Date().toISOString().slice(0, 10),
    cases: { imported: { sourceType: 'imported_trace', output: String(output), toolCalls } },
    quarantine: quarantine(parsed, ['output', 'toolCalls', 'results', 'samples', 'logs', 'resourceSpans'])
  };
}
