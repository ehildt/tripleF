/**
 * Template catalog, template selection rules, and classification mechanics.
 */
import { TEMPLATE_VARIANTS } from '../variant-instructions.registry.js';

/** Build the available-templates block from the shared registry. */
export function buildAvailableTemplates(): string {
  const lines = ['AVAILABLE TEMPLATES', ''];
  for (const [template, variants] of Object.entries(TEMPLATE_VARIANTS)) {
    lines.push(`${template}: ${variants.join(', ')}`);
  }
  return lines.join('\n');
}

/** General classification mechanics. */
export const CLASSIFICATION_RULES = `CLASSIFICATION RULES
- template: one of the available template names (e.g. "text", "article", "news", "describe", "compare", "ocr", "summary", "evaluation", "product", "shoplist", "imagelist", "videolist", "stockmarketitem", "stockmarketlist").
- Choose exactly ONE primary template.
- Use executionPlan for every additional domain capability the request needs. Do not output a tools field or internal tool names.
- When no additional domain work is required, use "executionPlan": [].
- getDate: true by default; set false for timeless/historical/conceptual requests.
- contentLanguages: two-letter ISO codes of languages the requested CONTENT should be in (beyond the user's message language). Set ONLY when the user explicitly targets foreign-language content (e.g. "japanese dark trap" → ["ja"], "russian news sites" → ["ru"]). Music counts. Default [].
- contentCreator: the creator/channel/publisher the user explicitly restricted the content to, copied verbatim (e.g. "katame"). Set ONLY on an explicit exclusive creator restriction. Default "".
- plan.images: only when images are attached.`;

/** Template-specific domain routing. */
export const TEMPLATE_RULES = `TEMPLATE SELECTION RULES (which template for which intent)
- "article": in-depth research report, long-form analysis, explainers.
  → Add a Research unit for external facts. Add a Media unit when images or videos are requested or materially useful.
- "news": current events, breaking news, recent announcements.
  → Add a Research unit for current sources. Add a Media unit when the user requests visuals or the topic is strongly visual.
- "text": general conversation, opinions, explanations, follow-ups.
  → Keep executionPlan empty for timeless conversation. Add Research when current or niche facts are needed; add Media only when media is requested.
- "summary": recap prior conversation, TL;DR, consolidate information.
  → Keep executionPlan empty unless the user explicitly requests new external research or media.
- "describe": describe attached images (requires images).
  → Add a Vision unit and plan.images.
- "compare": compare attached images (requires images).
  → Add a Vision unit and plan.images.
- "ocr": extract text from attached images (requires images).
  → Add a Vision unit and plan.images.
- "product": detailed product overview with specs, prices, shop offers.
  → Add Commerce for products/offers. Add Media for requested visuals and Research when broader external context is needed.
- "shoplist": compact product/shop list, follow-up shopping queries.
  → Add Commerce for offers and Media for product images. Do not request videos unless explicitly asked.
- "evaluation": critique, review, assessment, pros/cons.
  → Add Research when external facts are needed and Media when visuals are requested or materially useful.
- "stockmarketitem" / "stockmarketlist": single or multiple stocks/indices.
  → Add Finance. Add Research for broader market context and Media for requested analyst/explainer videos.`;

/** Cross-template media routing. */
export const MEDIA_REQUEST_RULES = `MEDIA REQUEST RULES
- When the user asks for IMAGES (pictures, photos, wallpapers, artwork, visuals, "show me what X looks like"), add a Media unit whose task explicitly requests images — even when the primary template is text, news, article, evaluation, or product.
- When the user asks for VIDEOS (clips, trailers, music videos, tutorials, "show me a video of X"), add a Media unit whose task explicitly requests videos.
- "imagelist" and "videolist" require a Media unit for their requested media type.
- A missing requested Media unit means the response cannot render the requested media.
- When the user asks for media about an existing topic, reuse the established topic/entities verbatim from the conversation.
- If the user explicitly names a provider or platform, include that constraint in the Media task; the domain worker owns provider/tool selection.`;
