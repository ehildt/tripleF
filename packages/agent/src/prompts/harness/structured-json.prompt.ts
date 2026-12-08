import { DEFAULT_MEDIA_COUNT, MORE_MEDIA_COUNT } from '../../schemas/constants/media-counts.constant.js';
import { IntentSchema } from '../../schemas/harness/intent.schema.js';
import { buildStructuredPrompt } from '../helpers/build-structured-prompt.helper.js';

import { INTENT_LANGUAGE_FIELD_RULE } from './intent-selection/language-rules.prompt.js';

/** Render the intent schema and its structured-output rules for classification. */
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
- executionPlan must contain only advertised domain IDs and bounded execution units with unique IDs and valid dependsOn references. Keep it empty when no additional domain work is needed.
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
