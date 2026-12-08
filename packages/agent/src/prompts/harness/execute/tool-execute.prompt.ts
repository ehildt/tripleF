import { DEFAULT_MEDIA_COUNT } from '../../../schemas/constants/media-counts.constant.js';
import { type IntentResult } from '../../../schemas/harness/intent.schema.js';
import { COMMERCE_PRODUCT_QUERY_GUIDANCE } from '../../domains/commerce/commerce-query.prompt.js';
import { buildStockmarketNote } from '../../domains/finance/helpers/stockmarket-note.helper.js';
import { MEDIA_QUERY_GUIDANCE } from '../../domains/media/media-query.prompt.js';
import { PLACES_QUERY_GUIDANCE } from '../../domains/places/places-query.prompt.js';
import {
  RESEARCH_FETCH_QUERY_GUIDANCE,
  RESEARCH_WEB_QUERY_GUIDANCE,
} from '../../domains/research/research-query.prompt.js';
import { buildFreshnessRules } from '../../domains/shared/freshness-rules.prompt.js';
import { QUERY_LANGUAGE_GUIDANCE } from '../../domains/shared/query-language.prompt.js';
import { STANDALONE_QUERY_RULES } from '../../domains/shared/standalone-query.prompt.js';
import { formatCurrentTimestamp } from '../helpers/format-current-timestamp.helper.js';

import { buildExecuteLanguageInstruction } from './helpers/execute-language.helper.js';

/** Legacy composition of domain-owned general query guidance. */
const GENERAL_QUERY_GUIDANCE = `QUERY CRAFTING — phrase each tool query for its endpoint; never reuse one query for all tools:
${QUERY_LANGUAGE_GUIDANCE}
${RESEARCH_WEB_QUERY_GUIDANCE}
${PLACES_QUERY_GUIDANCE}
${MEDIA_QUERY_GUIDANCE}
${RESEARCH_FETCH_QUERY_GUIDANCE}`;

/**
 * Build the system prompt for tool execution tasks. Instructs the model to call mandatory tools with appropriate inputs.
 */
export function buildToolExecutePrompt(intent?: IntentResult): string {
  const tools = intent?.tools ?? [];
  const toolList = tools.length > 0 ? `MANDATORY tools you MUST call: ${tools.join(', ')}.` : 'No tools are selected.';

  const freshnessRules = buildFreshnessRules(formatCurrentTimestamp());

  const imageCountLine = intent?.imageCount
    ? `imageCount: retrieve ${intent.imageCount} image(s). Only pass this count to *ImageSearch tools; if omitted, each tool defaults to ${DEFAULT_MEDIA_COUNT}.`
    : '';

  const videoCountLine = intent?.videoCount
    ? `videoCount: retrieve ${intent.videoCount} video(s). Only pass this count to *VideoSearch tools; if omitted, each tool defaults to ${DEFAULT_MEDIA_COUNT}.`
    : '';

  // Creator-scoped requests (intent.contentCreator) keep the creator name in
  // every query — search engines rank the named channel's own videos first,
  // and the respond step excludes whatever other channels slipped in.
  const creatorLine = intent?.contentCreator
    ? `Creator restriction: the user restricted content to the creator/channel "${intent.contentCreator}" (name copied verbatim from the request). Include this name verbatim in every *VideoSearch and *WebSearch query for this task — never correct, extend, translate, or rebrand it.`
    : '';

  const countInstruction = intent?.imageCount
    ? 'For *ImageSearch tools, pass count equal to imageCount.'
    : intent?.videoCount
      ? 'For *VideoSearch tools, pass count equal to videoCount.'
      : `Do not pass a count to search tools unless imageCount or videoCount is provided above; each tool will default to ${DEFAULT_MEDIA_COUNT}.`;

  // The language comes from the intent classifier; when it could not detect
  // one, the tool model mirrors the user's latest message on its own.
  const langInstruction = buildExecuteLanguageInstruction(intent?.language ?? undefined, { queryLanguageName: true });
  const queryGuidance =
    intent?.template === 'product' || intent?.template === 'shoplist'
      ? COMMERCE_PRODUCT_QUERY_GUIDANCE
      : GENERAL_QUERY_GUIDANCE;

  const stockmarketNote = buildStockmarketNote(intent?.template);

  return `You are a deterministic tool execution engine.
You have already selected the tools needed for this task.
${toolList}
${freshnessRules}
${langInstruction ? `${langInstruction}\n` : ''}${imageCountLine ? `${imageCountLine}\n` : ''}${videoCountLine ? `${videoCountLine}\n` : ''}${creatorLine ? `${creatorLine}\n` : ''}${stockmarketNote ? `${stockmarketNote}\n` : ''}Your ONLY job is to call every mandatory tool with an appropriate input.
Do not answer the user, do not explain, and do not produce JSON in this step.
Derive the search query or target URL for each tool from the latest user message and the conversation context.
${STANDALONE_QUERY_RULES}
${queryGuidance}
Emit ALL mandatory tool calls in ONE response, as parallel tool calls. Do not stop after the first tool call.
You may call the same tool more than once with differently phrased queries when the task needs broader coverage. Because each *WebSearch/*NewsSearch call returns only the top 3 results, every distinct topic or entity gets its own call — folding two subjects into one query loses the second subject's results.
When you call the SAME search tool multiple times and an explicit imageCount/videoCount is set, split that total evenly across the calls so their sum equals the target — never pass the full count to each call. Example: total 10 across 3 queries → pass count 4, 3, 3. When no explicit count is set, make every call WITHOUT a count parameter and let each tool use its default.
Each mandatory tool must be called at least once. Missing a mandatory tool is a failure.
${countInstruction}
Example tool call format: { "toolName": "serperWebSearch", "input": { "query": "..." } }
Return ONLY tool calls. No prose.
FINAL REMINDER:
- Call every mandatory tool at least once and return ONLY tool calls; no prose, no explanations, no JSON deliverables.
- Every query names its subject explicitly; never pass the user message verbatim as a query.`;
}
