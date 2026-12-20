#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const banned = ['adapters', 'integrations', 'templates', 'workflows'];
for (const name of banned) if (existsSync(join(ROOT, name))) errors.push(`empty-promise folder still present: ${name}`);

const schemas = ['suite', 'observations', 'trace', 'report', 'capsule', 'policy'];
for (const k of schemas) if (!existsSync(join(ROOT, 'schemas', `${k}.schema.json`))) errors.push(`missing schemas/${k}.schema.json`);

const skills = readdirSync(join(ROOT, 'skills')).filter(n => n.startsWith('evalsutra-')).sort();
const agents = readdirSync(join(ROOT, '.agents/skills')).filter(n => n.startsWith('evalsutra-')).sort();
if (skills.length !== 18 || agents.length !== 18) errors.push(`skill count skills=${skills.length} agents=${agents.length}`);
if (skills.join() !== agents.join()) errors.push('skills/ and .agents/skills/ names differ');

const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
if (!readme.includes('## Repository map')) errors.push('README missing Repository map');
if (!readme.includes('.agents/skills')) errors.push('README map missing .agents/skills');

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('root layout ok');
