# Reddit r/LocalLLaMA

Community rules: https://www.reddit.com/r/LocalLLaMA/about/rules

Disclose that you made it, keep self-promotion a small share of your activity, and use the resources flair.

## Title

I made an offline, keyless eval CLI for agents (Apache-2.0)

## Body

Disclosure: I built this.

EvalSutra grades recorded agent runs against rules you write first. It does not call any model, so it works next to a local setup. If a measurement is missing, the result is inconclusive.

The grader matches 104 of 104 synthetic known-answer cases. It ships 32 check types and has no runtime dependencies.

Run npx evalsutra demo to see a sample report. Feedback on the trace checks is welcome.
