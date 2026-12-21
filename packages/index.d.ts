// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
export function evaluateSuite(suite: unknown, observations: unknown, provenance?: unknown): unknown;
export function compareReports(baseline: unknown, candidate: unknown, options?: unknown): unknown;
export function evaluateAssertion(assertion: unknown, observation: unknown): { status: string; reason: string; detail: string };
export function validateSuite(suite: unknown): string[];
export function verifyReport(report: unknown): { ok: boolean; problems: string[] };
export function analyzeTrace(trace: unknown, options?: unknown): unknown;
export function loadBundle(options?: unknown): unknown;
export function intelStatus(options?: unknown): unknown;
export function scanProject(target: string, options?: unknown): unknown;
export function checkDeps(dir: string, options?: unknown): unknown;
export function applyPolicy(report: unknown, policy?: unknown, options?: unknown): unknown;
export const ASSERTION_TYPES: string[];
export const SCORING_VERSION: string;
