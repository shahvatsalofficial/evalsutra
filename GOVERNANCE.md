# Governance

Creator and maintainer: Vatsal Shah.

## Roles

- Maintainer: merges pull requests, cuts releases, and answers security reports.
- Code owners: `@shahvatsalofficial` and `@vatsalshah-ai` in `.github/CODEOWNERS`. A review request to `vatsalshah-ai` is required on every pull request.
- Contributors: anyone who opens an issue or a signed-off pull request.

## Decisions

Behaviour changes need a failing test, a CHANGELOG line, and docs that match the code. Architectural changes are recorded in the pull request. The maintainer has the final merge decision while the project has one active maintainer.

## DCO, not CLA

This project uses the Developer Certificate of Origin. Every commit must include `Signed-off-by`. There is no Contributor Licence Agreement.

## Security and releases

Security reports follow [SECURITY.md](SECURITY.md). A GitHub Release is cut only after required checks on `main` are green. npm publish uses trusted publishing when that one-time npm setup is in place. `GO_CANDIDATE` is not a release approval.

## Credit

Contributors are credited in the pull request and, when they ask, in release notes.
