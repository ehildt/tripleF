/** Research-owned web-search guidance used by legacy and isolated prompts. */
export const RESEARCH_WEB_QUERY_GUIDANCE = `- *WebSearch: precise factual queries with the key entities and qualifiers (version, model, location). Only add a year/recency qualifier when the FRESHNESS rules call for it — not for evergreen topics. Each call returns only the top 3 results, so a request spanning distinct topics or entities MUST issue one call per topic — never merge unrelated subjects into one query, or coverage is lost.`;

/** Research-owned fetch/scrape guidance used by legacy and isolated prompts. */
export const RESEARCH_FETCH_QUERY_GUIDANCE = `- *WebpageScrape / webFetch: the top 3 search results are already fetched automatically — call a fetch tool only for a specific page beyond those, when snippets are insufficient.`;

/** Research-worker endpoint guidance without media, commerce, or places policy. */
export const RESEARCH_WORKER_QUERY_GUIDANCE = `QUERY CRAFTING (research task):
${RESEARCH_WEB_QUERY_GUIDANCE}
${RESEARCH_FETCH_QUERY_GUIDANCE}`;
