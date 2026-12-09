import type { IntentDomainCapability } from '@triplef/agent/prompts';
import { type IntentResult, IntentSchema } from '@triplef/agent/schemas';
import { parseLlmJson } from '@triplef/helpers/parse-llm-json';

import { validateDomainExecutionPlan } from '../planning/validate-domain-execution-plan.helper.js';
import { expandToolAliases } from '../tools/expand-tool-aliases.helper.js';

import { normalizeVisionUnitInputs } from './normalize-vision-unit-inputs.helper.js';

/** Parse + validate the classifier's raw JSON into a typed intent. */
export function parseIntent(
  requestId: string,
  text: string,
  enabledToolNames: string[],
  domainCapabilities: readonly IntentDomainCapability[] = [],
): IntentResult {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) throw new Error('Intent classification returned empty output');

  try {
    const parsed = parseLlmJson(cleaned) as Record<string, unknown>;

    if (typeof parsed.imageCount === 'number' && parsed.imageCount < 0)
      parsed.imageCount = 0;

    if (typeof parsed.videoCount === 'number' && parsed.videoCount < 0)
      parsed.videoCount = 0;

    if (Array.isArray(parsed.tools))
      parsed.tools = expandToolAliases(parsed.tools, enabledToolNames);

    normalizeVisionUnitInputs(parsed);
    const validated = IntentSchema.parse(parsed);

    if (!validated.needsClarification)
      validateDomainExecutionPlan(validated.executionPlan, domainCapabilities);

    if (validated.tools)
      validated.tools = [...new Set(validated.tools)] as IntentResult['tools'];

    if (
      !validated.needsClarification &&
      validated.tools.length > 0 &&
      validated.executionPlan.length === 0
    )
      throw new Error(
        'Legacy tool selections require explicit domain execution units',
      );

    // Tool execution is exclusively domain-owned; redundant legacy selections
    // accompanying a valid unit plan are inert classifier output.
    validated.tools = [];
    return validated;
  } catch (error) {
    throw new Error('Intent classification produced invalid JSON', {
      cause: error,
    });
  }
}
