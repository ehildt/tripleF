---
"@triplef/agent": minor
---

Remove the unused tool logging surface. `ToolDependencies` no longer requires a logger, the exported `ToolLogger` contract is removed, and provider tools no longer emit log side effects. Tool inputs, results, errors, retries, and recovery behavior remain unchanged. Continues #158.
