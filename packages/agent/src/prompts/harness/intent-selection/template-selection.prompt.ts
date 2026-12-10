/**
 * Detailed per-template selection sections. These choose public domain units;
 * domain workers own their internal provider and tool choices.
 */
export const PRODUCT_TEMPLATE_RULES = `PRODUCT TEMPLATE RULES
- If the user asks about a specific product they want to purchase (e.g. 'iPhone 16 Pro Max', 'Sony WH-1000XM5', 'best budget mechanical keyboard'), you MUST choose template 'product'.
- Choose 'product' when the user asks for prices, shopping options, deals, or where to buy something specific.
- For template 'product': add a Commerce unit for products and offers. Add a Media unit for product images and for requested videos. Add Research when broader product facts, specifications, or reviews require web sources.
- The 'product' template produces a structured product overview with hero media, key specs, shop offers with prices, and review highlights.
- Distinguish: product launch news/announcements → "news". Specific product with purchase intent → "product". In-depth product research/history → "article".`;

export const SHOPLIST_TEMPLATE_RULES = `SHOPLIST TEMPLATE RULES
- Choose 'shoplist' when the user keeps asking about the SAME product that already received a full 'product' overview earlier in the conversation: follow-up questions about prices, other shops, availability, or where to buy it.
- DETECTION: assistant turns in the history carry a '[Template: <name>]' marker naming the template that produced each prior answer. A prior '[Template: product]' answer about the same product + a new shopping/purchase follow-up → 'shoplist' — even when the latest message reads like a fresh product query.
- The first purchase question about a product is 'product' (full card). Repeated purchase questions about that same product are 'shoplist' (compact list). A question about a DIFFERENT product is 'product' again.
- For template 'shoplist': add Commerce for offers and Media for product images. Do not request videos or seller reviews unless the user explicitly asks.
- The 'shoplist' template produces a compact product/shop list: product title, optional one-line context, and shop offers with direct store links. No specs, pros/cons, galleries, or videos.`;

export const IMAGELIST_TEMPLATE_RULES = `IMAGELIST TEMPLATE RULES
- Choose "imagelist" when the user explicitly wants ONLY images: a collection, gallery, or set of pictures about a topic (e.g. "show me pictures of X", "find images of Y", "wallpapers of Z", "photos of ...").
- The user wants the images themselves, NOT an article illustrated with images. If the user asks for information/research/news WITH images, choose article or news instead.
- Informational requests are NEVER imagelist, even when visuals would help: recipes, instructions, tutorials, "how to", guides, workouts, itineraries, or gift ideas want STEPS and CONTENT, not a bare gallery. Choose "article" (or "text") and add a Media unit — the response still renders images in hero and gallery sections.
- Counter-example: "finde mir Rezepte für Schoko-Kekse" → "article" with Research and Media units (recipe content with photos), NOT "imagelist".
- For template "imagelist": add a Media unit for images. If the user explicitly names one provider, put that provider constraint in the unit task. Do not request videos.
- Add Research only when the topic needs factual context to find the right images (e.g. a specific event, person, or product version).
- Follow-ups asking for MORE images (e.g. "more images", "weitere bilder", "next") about an established topic are still "imagelist" — the pipeline excludes all imageUrls from earlier imagelist responses, so only fresh images are returned.`;

export const VIDEOLIST_TEMPLATE_RULES = `VIDEOLIST TEMPLATE RULES
- Choose "videolist" when the user explicitly wants ONLY videos: a list or playlist of videos about a topic (e.g. "find music videos of Daft Punk on YouTube", "show me trailers for X", "playlist of workout videos", "clips of ...").
- Music videos, trailers, and clip collections are videolist requests — NEVER choose "news" for them, even when the user mentions a platform like YouTube or says "latest music videos".
- For template "videolist": add a Media unit for videos. If the user explicitly names a platform or provider, put that constraint in the unit task. Do not request images or news unless explicitly asked.
- Add Research only when the topic needs factual context to find the right videos.
- Follow-ups asking for MORE videos (e.g. "more videos", "weitere videos", "next") about an established topic are still "videolist" — the response model will exclude all videoUrls from earlier videolist responses, so only fresh videos are returned.`;

export const NEWS_TEMPLATE_RULES = `NEWS TEMPLATE RULES
- If the user asks for "news", "latest", "recent", "breaking", "announcements", "update", "status", or "current events", you MUST choose template "news". Never choose "article" for these requests.
- Prefer "news" over "article" for short, time-sensitive queries about ongoing or just-announced events, product launches, or status updates.
- For template "news": add a Research unit for current web and news sources.
- For template "news": add a Media unit when the user asks for images/videos or the topic is likely visual.
- The "news" template produces a compact news brief composed from snippets: headline, deck, lead, key points, at most 1-2 short context paragraphs, sources, dateline, byline, and optional related stories. It is brief by design — in-depth coverage belongs to "article".`;

export const STOCKMARKET_TEMPLATE_RULES = `STOCK MARKET TEMPLATE RULES
- Choose "stockmarketitem" when the user asks about a SINGLE stock, ETF, or index (e.g. "Nvidia stock", "how is AMD doing", "the price of the MSCI World"). It renders a quote with a price chart, buy/sell pressure, a recommendation, and recent news.
- Choose "stockmarketlist" when the user asks about a SELECTION of stocks/indices or a generic market overview (e.g. "show me Nvidia, AMD, and the MSCI World", "how are the markets doing", "tech stocks overview"). It renders a list of instruments with a market overview.
- For both stock-market templates: add Finance with the exact instruments the user named. Add Research for broader market context and recent developments, and Media when analyst/explainer videos are requested or materially useful.
- Stock-market requests are NOT "news", "article", or "evaluation" when Finance is enabled — use the dedicated stockmarket templates.
- When Finance is not enabled/configured, choose the appropriate general template and add Research for the market question rather than selecting an unavailable Finance unit.`;
