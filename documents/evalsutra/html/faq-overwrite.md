# Why did run refuse to write the report?

EvalSutra will not silently replace evidence. If the output folder already holds a report, run exits and asks for --force or a new --out folder. Writes are atomic, so a crash should not leave a half report as the finished file.

Updated 2026-12-24. Source: docs/faq.json.
