# Show HN

Community rules: https://news.ycombinator.com/showhn.html

Something people can try, made by the poster. No asking friends to upvote.

## Title

Show HN: EvalSutra, offline evals for AI agents that never guess a pass

## Body

I built EvalSutra because my agents kept saying "done" when a tool call had failed. You write rules first, record what the agent did, and EvalSutra grades that record. Missing evidence is inconclusive, and another model's opinion cannot prove a pass.

It runs offline with no API key and no runtime dependencies. The grader gets 104 of 104 known-answer cases right, with 0 false passes. Those cases are synthetic, so treat that as a check of the grader, not a claim about your agent.

Try it: npx evalsutra demo --bad

I would like feedback on the rule format and on what evidence you record today.
