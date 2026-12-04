---
"@triplef/server": patch
"@triplef/memory": patch
---

Migrate application logging to the published context-first `@triplef/core-logger` API. Inject structured loggers throughout both applications, preserve the agent tool contract through local adapters, retain BullMQ job formatting, and align application and queue log-level, service, timestamp, and bootstrap configuration. Implements the application portion of #158.
