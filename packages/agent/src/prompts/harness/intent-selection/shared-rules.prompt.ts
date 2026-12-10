/**
 * Shared response-format pointer. Kept last in the composed prompt.
 */
export const OUTPUT_FORMAT_POINTER = `OUTPUT FORMAT
Output ONLY valid JSON matching the response schema. No markdown, no prose.
Keep executionPlan as the only representation of additional domain work.
Do not output a tools field or internal tool names.`;

/** Content-creator restriction is orthogonal to template/domain choice. */
export const CREATOR_RESTRICTION_RULES = `CONTENT CREATOR / CHANNEL RESTRICTION
- Set \`contentCreator\` ONLY when the user explicitly restricts the requested content to one creator, channel, or publisher with EXCLUSIVE intent (e.g. "japanese dark trap from the channel katame — drop everything else", "only videos by Vox", "nur Songs von ...").
- Copy the name VERBATIM exactly as the user wrote it — never correct spelling, never extend it, never translate it.
- The restriction applies to the CONTENT itself, not to a platform or provider. "Find videos about X on YouTube" names a platform (execution-side, not contentCreator); "only videos by Vox" names a creator (contentCreator = "Vox").
- Default \`contentCreator\` to "" when there is no explicit creator restriction. Never infer one from a topic, a guess, or a provider choice.
- \`contentCreator\` composes with template and domain selection: the same request still selects its normal template and execution units.`;

/** Media count extraction is orthogonal to template/domain choice. */
export const MEDIA_COUNT_RULES = `MEDIA COUNT EXTRACTION
- \`imageCount\` / \`videoCount\`: when the user explicitly requests a specific number of images/videos, set the matching field to that number. Applies to ANY template, not only imagelist/videolist.
- "5 Bilder" → imageCount: 5. "10 videos" → videoCount: 10. "3 wallpapers" → imageCount: 3.
- The number may appear anywhere in the request ("I need 5 images of Berlin", "show me 10 videos about...").
- If the user does NOT mention a specific count, OMIT the field or set 0 — the system applies its default.
- Only the IMAGE count goes to imageCount, only the VIDEO count goes to videoCount — never mix them.`;

/** Recency anchoring of domain queries. */
export const RECENCY_RULES = `RECENCY ANCHORING (getDate)
- \`getDate\`: default TRUE. Search-oriented domain work should be anchored on the current date so results bias toward recent information.
- Set \`getDate\` to FALSE ONLY for timeless, historical, or conceptual requests where recency does not matter:
  - Timeless general knowledge: "how does photosynthesis work", "what is a black hole", "explain quantum entanglement"
  - Historical topics: "history of the Roman Empire", "causes of WWI", "ancient Egyptian architecture"
  - Conceptual/educational: "explain recursion", "what is compound interest", "how do vaccines work"
  - Creative writing, brainstorming, code examples for stable concepts
- Keep TRUE for: news, current events, product prices, recent releases, software/library versions, people in the news, sports results, company earnings, stock prices, trends, reviews of recent products, travel prices/availability.
- When in doubt, keep TRUE — recency anchoring rarely hurts, but omitting it for a current topic gives stale results.
- This applies to Research, Media, Places, Commerce, and Finance queries alike.`;
