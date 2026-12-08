import { DEFAULT_MEDIA_COUNT, MORE_MEDIA_COUNT } from '../../schemas/constants/media-counts.constant.js';
import { IntentSchema } from '../../schemas/harness/intent.schema.js';
import { buildStructuredPrompt } from '../helpers/build-structured-prompt.helper.js';

import { INTENT_LANGUAGE_FIELD_RULE } from './intent-selection/language-rules.prompt.js';

/** Static prompt strings for intent classification. */

/**
 * Structured JSON schema and rules that instruct the model how to produce
 * valid intent classification output. Moved out of the action class to keep
 * it under 350 lines.
 */
export function buildStructuredJsonPrompt(): string {
  return buildStructuredPrompt(
    IntentSchema,
    {
      before: 'OUTPUT FORMAT — you must output ONLY valid JSON matching this exact schema:',
      after: `
RULES:
- No markdown code fences.
- No explanations, preamble, or postscript.
- Never output undefined or null. Omit optional fields you cannot fill.
- Prompt must be one of the valid variants for the selected template.
- Tools array must contain only exact tool names from the enabled list.
- Do NOT use category names (imageSearch, newsSearch, videoSearch, pageFetch) as tool names.
- contextSummary: MUST be in the language identified by the "language" field.
- clarificationQuestion: MUST be in the language identified by the "language" field.
- reasoning: MUST be in the language identified by the "language" field.
- If the request is ambiguous set needsClarification=true and provide a concise question in the language identified by the "language" field. The question must offer the most likely interpretations as options.
- imageCount: set only when the user explicitly requests a number of images, or asks for more images without a number (then ${MORE_MEDIA_COUNT}); otherwise omit — the system uses the configured reference-pool default (Settings Sources) for describe/compare/ocr and ${DEFAULT_MEDIA_COUNT} for other templates.
- videoCount: set only when the user explicitly requests a number of videos, or asks for more videos without a number (then ${MORE_MEDIA_COUNT}); otherwise omit — the system defaults to ${DEFAULT_MEDIA_COUNT}.
- contentCreator: set only on an explicit creator/channel restriction with exclusive intent (per CREATOR RESTRICTION above) — the name copied verbatim; otherwise omit or leave empty.
- plan.images.resize should be true when images are present, unless the user explicitly asks for full resolution.
- plan.images.variants should only include variants that would materially improve the analysis. Leave empty if the original is sufficient.
- language: detect from the latest user message. ${INTENT_LANGUAGE_FIELD_RULE} Never default to English. If genuinely undetectable, omit the field. ALL human-readable text must be in that language.

FINAL REMINDER:
- Output ONLY valid JSON matching the exact schema above. No markdown code fences, no explanations, preamble, or postscript.`,
    },
    { overrides: { tools: '["toolName"]' } },
  );
}

/**
 * JSON correction prompt for when the model's intent classification could not
 * be parsed at all (empty output or output that fails the intent schema).
 */
export function buildIntentCorrectionPrompt(error: string): string {
  return `Your previous response was not valid.
Error: ${error}

Return ONLY a single valid JSON object matching the intent schema exactly.
All object keys must be quoted with double quotes.
Do not add markdown code fences, explanations, or extra text.

- plan: must be an object — never null, never a string. Omit it when unused.
- Omit any other optional field instead of setting it to null.

FINAL REMINDER:
- Return ONLY a single valid JSON object. No markdown code fences, no explanations, no extra text.`;
}

/**
 * Language correction prompt for when the model's intent classification is missing
 * a valid language field.
 */
export const languageCorrectionPrompt = `Your previous response was not valid.
Error: the "language" field is required and must be an ISO-639 alpha-2 code.

Return ONLY a single valid JSON object.
All object keys must be quoted with double quotes.
Do not add markdown code fences, explanations, or extra text.
Ensure the "language" field is present and has the correct value.

- language: detect from the latest user message. ${INTENT_LANGUAGE_FIELD_RULE} Pick the most likely ISO-639 alpha-2 code; never default to English.
- All human-readable text (reasoning, contextSummary, clarificationQuestion) MUST be in the language identified by the "language" field.
- Never use English unless the user wrote in English.

FINAL REMINDER:
- Return ONLY a single valid JSON object with all required keys, including "language". No markdown code fences, no explanations, no extra text.`;
