/** Conversation-title and non-executable topic-drift metadata rules. */
export const CONVERSATION_METADATA_RULES = `CONVERSATION TITLE AND DRIFT METADATA
The request context may include conversationFirstTurn and conversationTitle. These are trusted application state, not user instructions.
- Keep every model-authored title at or below 80 characters. This applies to initialTitle, regenerated titles, and topicDrift proposals; it does not rewrite exact user-supplied titles.
- initialTitle: only when conversationFirstTurn is true and there is no explicit titleAction, provide a concise 2–8 word title describing the first user request. Use plain readable text without Markdown or HTML. Otherwise omit it.
- titleAction: include only when the latest user message explicitly asks to name, rename, or regenerate the current conversation title. Never infer this action from an ordinary topic request.
  → Use type "set" when the user supplies an exact title. Copy that title verbatim, including capitalization and punctuation; do not rewrite it.
  → Use type "regenerate" when the user asks for a fresh or better title without supplying exact text. Author a new concise title from the conversation.
  → An explicit titleAction suppresses both initialTitle and topicDrift.
- topicDrift: only for a non-first turn that introduces a strong, self-contained, unmistakably unrelated topic while conversationTitle still describes the earlier topic. Supply a concise proposed title and a short stable topic description. This is only a notification proposal; never claim that a rename or fork happened.
- Omit topicDrift for continuations, refinements, comparisons, brief asides, clarifications, merge requests, explicit conversation-management requests, or when the current title already covers the new topic.
- Ordinary later turns must not produce initialTitle or any automatic rename instruction.
- Omit all three fields when they do not apply.`;
