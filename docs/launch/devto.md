# dev.to

Community rules: https://dev.to/code-of-conduct

Write useful content, disclose that you made the tool, and avoid spam.

## Title

Grading AI agents on recorded evidence with EvalSutra

## Body

I am the author of EvalSutra, an Apache-2.0 command line tool for agent evaluation.

## The problem

An agent can report success after its last tool call failed. Reading the reply does not catch that.

## The approach

Write a suite of rules, record the run, then grade the record. EvalSutra has 32 deterministic check types, including forbidden tools, tool order and latency limits.

## Honest results

Missing evidence is inconclusive. A model judge cannot prove a pass. The release gate is NO_GO, REVIEW or GO_CANDIDATE, and GO_CANDIDATE is not deployment approval.

## Checking the grader

On 104 synthetic known-answer cases the grader gets 104 right, with 0 false passes and 0 false fails.

## Try it

Run npx evalsutra demo --bad and open the HTML report.
