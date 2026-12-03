---
"@triplef/obsidian-api": patch
"@triplef/agent": minor
---

Give each conversation a stable, model-named Obsidian root folder suffixed with its full conversation ID. Persist and reuse that folder across turns, mark the initial root-note creation explicitly, search before creating to avoid duplicate notes, use distinct Overview names for branch notes, and reject new note paths whose basename matches a destination folder. Preserve working-note semantics and require clarification instead of automatically restructuring legacy colliding layouts.
