# @triplef/obsidian-api

## 1.0.3

### Patch Changes

- 0223556: Give each conversation a stable, model-named Obsidian root folder suffixed with its full conversation ID. Persist and reuse that folder across turns, mark the initial root-note creation explicitly, search before creating to avoid duplicate notes, use distinct Overview names for branch notes, and reject new note paths whose basename matches a destination folder. Preserve working-note semantics and require clarification instead of automatically restructuring legacy colliding layouts.

## 1.0.0

Initial standalone Obsidian Local REST API client package, extracted from `@triplef/agent`.
