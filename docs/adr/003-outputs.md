# ADR 003: JSON, Markdown, HTML, and JUnit reports

- Status: accepted
- Date: 2026-12-23
- Context: People, auditors, and CI need different views of the same result.
- Decision: Write four report formats from one evaluation object.
- Consequences: HTML stays script-free. JSON remains the source for verify-report.
