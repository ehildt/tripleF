/** Vision-owned endpoint guidance for identifying and analyzing attached images. */
export const VISION_IMAGE_TASK_QUERY_GUIDANCE = `QUERY CRAFTING (image task) — phrase each tool query for its endpoint; never copy one query across tools:
- Identify the subject first: read the visible signals (on-screen text, logos, watermarks, characters, outfits, UI elements) and use the filenames in the image inventory as hints. Filenames are hints, never verbatim queries.
- *WebSearch: short factual identification queries — start with the broad subject name (e.g. "Stellar Blade Eve"), then narrow with the visible clues in later calls. Use them to confirm the subject and find authoritative pages.
- *ImageSearch: a short standalone visual description of the subject for reference images (e.g. "Stellar Blade Eve nano suit official art"). 3–10 words, no questions, no full sentences.
- If the subject stays genuinely unknown after inspecting the image(s), call the tools with your best visual descriptor anyway — never with the user's verbatim message.
- Emit EVERY selected tool call in ONE response as parallel tool calls. A selected tool that is never called is a failure.`;

/** Vision-owned fan-out bounds for image identification and supporting media searches. */
export const VISION_IMAGE_TASK_FANOUT_RULES = `FAN-OUT — image identification needs broader coverage than a single query per tool:
- Order queries from GRANULAR to SPECIFIC: the FIRST query names the broadest plausible subject (e.g. "Stellar Blade Eve"), and each later query narrows it with the visible clues (outfit, colors, scene, UI elements, character). Never emit only narrow queries — a broad first query is what surfaces the subject when the image is ambiguous, and a narrow-only set backfires when the specific guess is wrong.
- Call EVERY selected *WebSearch tool at least once and use it for GENERAL coverage: start with the broad identification query (subject name, optionally with a category), then a more specific corroboration query. The web search is not limited to the narrowest guess — it confirms the subject and finds authoritative pages.
- Call EVERY selected *ImageSearch tool at least once, one call per enabled provider (e.g. serperImageSearch and brightDataImageSearch) — providers return different result sets, and the respond step later selects from every candidate by search-result evidence, so extra candidates are simply not picked, never harmful.
- Call each *ImageSearch tool 2–4 times: the broad subject query first, then progressively more specific visual descriptors (character or outfit, distinctive feature, official art / key visual). More than 4 is waste.
- Call EVERY selected *VideoSearch tool at least once with the subject plus a video type (e.g. "Stellar Blade trailer", "Stellar Blade gameplay") — videos feed the response's video gallery.
- When an explicit imageCount/videoCount is set, split the total evenly across the parallel calls so their sum equals the target — never pass the full count to each call. When no count is set, omit count entirely and let each tool use its default.`;
