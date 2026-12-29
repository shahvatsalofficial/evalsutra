# Reddit r/AI_Agents

Community rules: https://www.reddit.com/r/AI_Agents/about/rules

Lead with what you learned, disclose ownership, and follow the self-promotion rules.

## Title

What I learned building a release gate for AI agents

## Body

I built EvalSutra, an open-source tool that grades recorded agent runs. Three lessons:

- A confident final answer says little. Check the tool calls and the end state.
- Missing data should block a release decision, not count as a pass.
- A model judge can flag a problem, but I do not let it approve a release alone.

The grader is tested on 104 synthetic known-answer cases and gets 104 right. Code is Apache-2.0. I am curious how others decide when an agent change is ready.
