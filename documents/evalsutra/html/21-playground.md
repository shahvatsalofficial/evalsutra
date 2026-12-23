# Playground

Paste a suite and observations. The page grades them in the browser with a documented assertion subset. Nothing is uploaded. The CLI remains the source of truth.

## Try the demo

The form starts with the bundled demo suite. Press **Grade**. You should see `GO_CANDIDATE` on the good demo and `NO_GO` if you paste the failing observations.

## Limits

- Playground supports: `equals`, `normalized_equals`, `contains`, `not_contains`, `regex`, `json_has_keys`, `required_tools`, `forbidden_tools`, `tool_order`, `max_steps`, `max_latency_ms`.
- Other assertion types show `not_supported` and cannot prove a pass.
- Weak sources (`model_judge`, `unverified_claim`, unlabelled) cannot prove a pass.
- `GO_CANDIDATE` is not deployment approval.

## Search

Use the search box in the header to filter documentation titles and FAQ questions. Search runs in this browser only.
