#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
const title = process.env.PR_TITLE ?? process.argv[2] ?? '';
// Dependabot builds its own long titles from package and folder names.
const max = /^deps(\(.+\))?: /.test(title) ? 200 : 90;
if (typeof title !== 'string' || title.length < 8 || title.length > max) {
  console.error('PR title must be 8 to ' + max + ' characters');
  process.exit(1);
}
if (!/^(feat|fix|docs|chore|test|ci|refactor)(\(.+\))?: /.test(title) && !/^deps: /.test(title)) {
  console.error('PR title must start with feat|fix|docs|chore|test|ci|refactor or deps:');
  process.exit(1);
}
console.log('pr title ok');
