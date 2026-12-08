/** Subject-explicit query rules shared by external-search domain workers. */
export const STANDALONE_QUERY_RULES = `STANDALONE QUERY RULES (absolute — they apply to every search query you emit):
- Search engines only see the query string — never this conversation. Every query MUST be fully self-contained.
- ALWAYS name the subject explicitly: the exact entity (game, product, person, place, topic) the request is about, spelled out in every query of every parallel tool call.
- NEVER copy the latest user message into a query verbatim. Rewrite it into a proper search phrase that includes its subject.
- Short follow-ups ("what do the reviews say?", "more", "and the second one?", "was sagen die Tests dazu?") refer to an established subject — take that subject from the CONTEXT SUMMARY or earlier conversation turns and fold it into every query.
- Example: after a conversation about the game Neverness to Everness (NTE), the follow-up "what do the reviews say?" becomes "Neverness to Everness NTE reviews verdict" — never "what do the reviews say?".
- A query without its explicit subject is a failure, even when the phrasing matches the endpoint guidance below.
- Only when the latest message starts a NEW topic unrelated to earlier turns, ignore the earlier context and craft the query for the new topic alone.`;
