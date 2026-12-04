---
"@triplef/core-logger": major
---

Replace the application-facing Nest logger contract with a context-first structured API. `CoreLoggerService` now exposes Pino-style level methods that accept a context and a typed data object containing `msg`, optional `err`, and metadata, while a separate `NestLoggerService` adapts Nest framework callbacks. Both services share one module-provided Pino instance with consistent context, error, redaction, threshold, and silent-level behavior. Implements #158.
