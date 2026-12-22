// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline Ed25519 signatures. RFC 8785-style canonical JSON for the signed payload.
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';

export function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
}

export function signBytes(bytes, privateKeyPem) {
  return sign(null, Buffer.from(bytes), createPrivateKey(privateKeyPem)).toString('base64');
}

export function verifyBytes(bytes, signatureB64, publicKeyPem) {
  try {
    return verify(null, Buffer.from(bytes), createPublicKey(publicKeyPem), Buffer.from(String(signatureB64).trim(), 'base64'));
  } catch {
    return false;
  }
}

export function signObject(obj, privateKeyPem) {
  const payload = canonical(obj);
  return { payload, signature: signBytes(payload, privateKeyPem), alg: 'ed25519' };
}

export function verifyObject(obj, signatureB64, publicKeyPem) {
  return verifyBytes(canonical(obj), signatureB64, publicKeyPem);
}

export function loadPem(path) {
  return readFileSync(path, 'utf8');
}
