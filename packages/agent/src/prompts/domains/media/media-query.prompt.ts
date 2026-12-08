/** Media-owned image and video query guidance shared with the legacy prompt. */
export const MEDIA_QUERY_GUIDANCE = `- *ImageSearch: short visual descriptions of the subject.
- *VideoSearch: subject plus the video type (e.g. "review", "trailer", "tutorial"); vary queries between fresh and evergreen angles as the FRESHNESS rules describe.`;

/** Media-worker endpoint guidance without unrelated domain rules. */
export const MEDIA_WORKER_QUERY_GUIDANCE = `QUERY CRAFTING (media task):
${MEDIA_QUERY_GUIDANCE}`;
