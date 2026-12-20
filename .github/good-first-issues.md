# Good first issues

These ten items are small, documented, and do not need a network or a new dependency.

1. Add a FAQ entry that shows `evalsutra validate --kind observations --in examples/demo-observations.json` and the real success line.
2. Add a test that `validate --kind policy --in policies/default.json` exits 0.
3. Add a test that `validate --kind trace --in` rejects a file whose `events` value is an object.
4. Document the six schema files in `documents/evalsutra/04-technical-reference.md` with one example command.
5. Add a test that a suite with an extra top-level property fails `validate` with exit 4.
6. Add a Windows path test whose folder name contains a space and a non-ASCII character. `tests/paths.test.mjs` already covers the main case; extend it if a host still fails.
7. Make `scripts/check-docs.mjs` fail when README no longer contains the Repository map heading.
8. Add `schemas/*.schema.json` to the package `files` list if a pack smoke test shows they are missing.
9. Add a CHANGELOG Unreleased heading when the next behaviour change lands, and keep a single Unreleased section.
10. Copy a new sentence from CONTRIBUTING.md into `documents/evalsutra/12-contributor-handbook.md` so the handbook matches the 3-command setup.
