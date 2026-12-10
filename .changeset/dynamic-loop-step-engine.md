---
"@triplef/server": minor
"@triplef/memory": patch
"@triplef/dashboard": patch
---

Implement the dynamic loop-step engine for #173.

- Replace the fixed shared harness pipeline with typed execution plans, isolated domain registries and workers, versioned input/output contracts, and domain-scoped tools.
- Add durable, event-driven BullMQ execution with request-scoped subscriptions, dependency joins, reliable output publication, idempotent retries and recovery, correlated cancellation and DLQ handling, and retention cleanup.
- Keep final Assistant composition, sanitization, streaming, memory work, and the single terminal response under the parent request lifecycle, including optional non-blocking Obsidian curation.
- Align memory payload normalization and dashboard completion typing with the new harness contracts.
