# What are the exit codes?

Exit 0 means the command succeeded. Exit 1 is a usage error. Exit 2 is NO_GO or a regression. Exit 3 is REVIEW or inconclusive. Exit 4 is invalid evidence. Scripts and CI should treat any non-zero code as a failed gate unless you document otherwise.

Updated 2026-12-24. Source: docs/faq.json.
