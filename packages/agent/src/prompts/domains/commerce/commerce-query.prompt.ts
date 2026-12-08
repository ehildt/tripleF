/** Commerce-owned product and shopping query guidance shared with legacy execution. */
export const COMMERCE_PRODUCT_QUERY_GUIDANCE = `QUERY CRAFTING (product task) — phrase each tool query for its endpoint; never reuse one query for all tools:
- Language: phrase descriptive query words (review/test/unboxing/specs) in the detected user language; keep product names, brand names, and model numbers verbatim.
- *ShoppingSearch: the bare product name with exact model number (e.g. "Sony WH-1000XM5"). No extra words like "buy", "price", or "review".
- *WebSearch: factual queries such as "<product> specifications" and "<product> review" for editorial reviews and facts. Each call returns only the top 3 results — one call per distinct aspect, never merge different aspects into one query.
- *ImageSearch: "<product>" optionally with "official" for clean product shots.
- *VideoSearch: "<product> review", "<product> hands-on", or "<product> unboxing".
- *WebpageScrape / webFetch: fetch the most authoritative review or spec page discovered by the *WebSearch results when snippets are insufficient. The top 3 search results are already fetched automatically — only fetch pages beyond those.`;
