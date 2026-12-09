---
name: review
description: Delegate review of provided content or a path to another Pi agent and act on its response.
---

# Review

Invoke `pi --print --tools read --no-extensions --no-mcp` from the repository root with the provided content or path. Resolve `references/reviewer.md` relative to this skill directory and tell the invoked agent to read that file and follow its instructions for the supplied content. Instruct the reviewer to respond only with findings and never implement them; the parent agent alone acts on the findings and changes the code. Use `--model` with `PI_REVIEWER_MODEL` when set; otherwise use the current `PI_MODEL`, preserving `PI_PROVIDER` with `--provider` when set. Wait for the findings before making implementation changes.
