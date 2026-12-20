// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline JSON Schema subset used by `evalsutra validate`. No network, no extra packages.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../cli/install.mjs';

export const SCHEMA_KINDS = ['suite', 'observations', 'trace', 'report', 'capsule', 'policy'];
const MAX_ERRORS = 50;

function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

export function loadSchema(kind) {
  if (!SCHEMA_KINDS.includes(kind)) throw new Error(`unknown schema kind ${kind}`);
  const path = join(ROOT, 'schemas', `${kind}.schema.json`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number' && Number.isInteger(v)) return 'integer';
  return typeof v;
}

function resolveRef(root, ref) {
  if (typeof ref !== 'string' || !ref.startsWith('#/')) throw new Error(`unsupported $ref ${ref}`);
  let cur = root;
  for (const part of ref.slice(2).split('/')) {
    const key = part.replace(/~1/g, '/').replace(/~0/g, '~');
    if (!isPlainObject(cur) || !Object.hasOwn(cur, key)) throw new Error(`unresolved $ref ${ref}`);
    cur = cur[key];
  }
  return cur;
}

function check(data, schema, path, errors, root) {
  if (errors.length >= MAX_ERRORS) return;
  if (schema === true || schema === undefined) return;
  if (schema === false) { errors.push(`${path}: schema rejects every value`); return; }
  if (!isPlainObject(schema)) { errors.push(`${path}: schema must be an object`); return; }
  if (schema.$ref) {
    check(data, resolveRef(root, schema.$ref), path, errors, root);
    return;
  }
  if (schema.const !== undefined && data !== schema.const) errors.push(`${path}: must equal ${JSON.stringify(schema.const)}`);
  if (Array.isArray(schema.enum) && !schema.enum.some(v => v === data)) errors.push(`${path}: must be one of ${schema.enum.map(v => JSON.stringify(v)).join(', ')}`);
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const actual = typeOf(data);
    const ok = types.some(t => t === actual || (t === 'number' && (actual === 'number' || actual === 'integer')));
    if (!ok) { errors.push(`${path}: expected ${types.join('|')}, got ${actual}`); return; }
  }
  if (typeof data === 'string') {
    if (schema.minLength !== undefined && data.length < schema.minLength) errors.push(`${path}: shorter than ${schema.minLength}`);
    if (schema.maxLength !== undefined && data.length > schema.maxLength) errors.push(`${path}: longer than ${schema.maxLength}`);
    if (schema.pattern !== undefined) {
      let re;
      try { re = new RegExp(schema.pattern); } catch { errors.push(`${path}: schema pattern is invalid`); return; }
      if (!re.test(data)) errors.push(`${path}: does not match ${schema.pattern}`);
    }
  }
  if (typeof data === 'number') {
    if (schema.minimum !== undefined && data < schema.minimum) errors.push(`${path}: < ${schema.minimum}`);
    if (schema.maximum !== undefined && data > schema.maximum) errors.push(`${path}: > ${schema.maximum}`);
  }
  if (Array.isArray(data)) {
    if (schema.minItems !== undefined && data.length < schema.minItems) errors.push(`${path}: fewer than ${schema.minItems} items`);
    if (schema.maxItems !== undefined && data.length > schema.maxItems) errors.push(`${path}: more than ${schema.maxItems} items`);
    if (schema.items) data.forEach((item, i) => check(item, schema.items, `${path}[${i}]`, errors, root));
  }
  if (isPlainObject(data)) {
    const props = isPlainObject(schema.properties) ? schema.properties : {};
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) if (!Object.hasOwn(data, key)) errors.push(`${path}: missing ${key}`);
    }
    for (const [key, value] of Object.entries(data)) {
      if (Object.hasOwn(props, key)) check(value, props[key], `${path}.${key}`, errors, root);
      else if (schema.additionalProperties === false) errors.push(`${path}: unexpected property ${key}`);
      else if (isPlainObject(schema.additionalProperties)) check(value, schema.additionalProperties, `${path}.${key}`, errors, root);
    }
  }
}

export function validateAgainstSchema(data, schema) {
  const errors = [];
  check(data, schema, '$', errors, schema);
  return errors;
}

export function validateKind(kind, data) {
  return validateAgainstSchema(data, loadSchema(kind));
}
