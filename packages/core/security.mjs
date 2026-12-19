// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { createHash } from 'node:crypto';

const PATTERNS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/g, '[REDACTED_GITHUB_TOKEN]'],
  [/\bgithub_pat_[A-Za-z0-9_]{30,}\b/g, '[REDACTED_GITHUB_TOKEN]'],
  [/\bsk_live_[A-Za-z0-9]{16,}\b/g, '[REDACTED_STRIPE_KEY]'],
  [/\bsk_test_[A-Za-z0-9]{16,}\b/g, '[REDACTED_STRIPE_KEY]'],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, '[REDACTED_SLACK_TOKEN]'],
  [/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_GOOGLE_KEY]'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_JWT]'],
  [/\bnpm_[A-Za-z0-9]{30,}\b/g, '[REDACTED_NPM_TOKEN]'],
  [/\bhf_[A-Za-z0-9]{20,}\b/g, '[REDACTED_HF_TOKEN]'],
  [/\b(?:postgres|postgresql|mysql|mongodb|redis|amqp):\/\/[^:\s]+:[^@\s]+@/gi, '[REDACTED_DB_URL]'],
  [/AccountKey=[A-Za-z0-9+/=]{16,}/g, 'AccountKey=[REDACTED]'],
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, '[REDACTED_AWS_KEY]'],
  [/\b(?:aws_secret_access_key|AWS_SECRET_ACCESS_KEY)\s*[=:]\s*[A-Za-z0-9/+=]{30,}/g, '[REDACTED_AWS_SECRET]'],
  [/"private_key_id"\s*:\s*"[0-9a-fA-F-]{36}"/g, '"private_key_id":"[REDACTED_KEY_ID]"'],
  [/\bSK[0-9a-fA-F]{32}\b/g, '[REDACTED_TWILIO_KEY]'],
  [/\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b/g, '[REDACTED_SENDGRID_KEY]'],
  [/\bsk-[A-Za-z0-9_-]{20,}\b/g, '[REDACTED_API_KEY]'],
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{20,}/g, 'Bearer [REDACTED]']
];

export function redact(text) {
  return PATTERNS.reduce((s, [re, rep]) => s.replace(re, rep), String(text));
}
export const hasSecret = text => redact(text) !== String(text);
export const redactDeep = v => JSON.parse(redact(JSON.stringify(v)));

const stable = v => Array.isArray(v) ? v.map(stable)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, stable(v[k])])) : v;
export const stableStringify = v => JSON.stringify(stable(v));
export const sha256 = data => createHash('sha256').update(data).digest('hex');
export const digest = v => sha256(stableStringify(v));
