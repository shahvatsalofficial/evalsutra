# ADR 002: Node.js with zero runtime dependencies

- Status: accepted
- Date: 2026-12-23
- Context: The tool must run on Windows and Linux with Node 22+.
- Decision: Ship ESM JavaScript and no runtime packages.
- Consequences: Browser playground uses a documented subset, not the full Node grader.
