# Benchmarks

These numbers come only from `benchmarks/results.json`. They are not typed by hand.

## Counts

| Field | Value |
|---|---|
| Version | 0.10.0 |
| Date | 2026-12-29 |
| Seed | 1 |
| Cases | 104 |
| Correct | 104 |
| False pass | 0 |
| False fail | 0 |
| Review rate | 0 |

## Chart

Correct 104 of 104. False pass 0. False fail 0.

## Method

The run grades the self-audit known-answer table twice with a fixed date and seed. Two runs must give the same counts on Windows and Linux. Timing is report only.

Reproduce: `node scripts/run-benchmarks.mjs --check`.

## Where we are weak

- On this known-answer table the grader matched every listed row. That table is finite. It does not prove live agents, live IDEs, or other products.

This page does not rank EvalSutra against other tools. See [Compare](18-compare.md).
