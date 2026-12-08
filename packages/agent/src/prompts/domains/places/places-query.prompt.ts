/** Places-owned local-search and business-review query guidance. */
export const PLACES_QUERY_GUIDANCE = `- *ReviewsSearch: reviews BUSINESSES only — call it with an exact business or place name, never with a product or topic.
- *PlacesSearch: phrase it like a Google Maps search — a business name or "<business type> in <location>".`;

/** Places-worker endpoint guidance without research or media policy. */
export const PLACES_WORKER_QUERY_GUIDANCE = `QUERY CRAFTING (places task):
${PLACES_QUERY_GUIDANCE}`;
