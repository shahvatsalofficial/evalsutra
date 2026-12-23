# ADR 001: Offline by default

- Status: accepted
- Date: 2026-12-23
- Context: Users need to grade agent evidence without sending data out.
- Decision: Replay reads local JSON. Network stays opt-in.
- Consequences: Live model calls are out of scope for the default path.
