import type { IntentDomainCapability } from '@triplef/agent/prompts';
import { type IntentResult, IntentSchema } from '@triplef/agent/schemas';
import { parseLlmJson } from '@triplef/helpers/parse-llm-json';

import { validateDomainExecutionPlan } from '../planning/validate-domain-execution-plan.helper.js';

import { normalizeVisionUnitInputs } from './normalize-vision-unit-inputs.helper.js';

/** Parse + validate the classifier's raw JSON into a typed intent. */
export function parseIntent(
  requestId: string,
  text: string,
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

    // Unknown object keys are stripped by the public schema. Guard the former
    // selection key so nonempty tool output cannot silently discard domain work.
    if (
      parsed.needsClarification !== true &&
      'tools' in parsed &&
      (!Array.isArray(parsed.tools) || parsed.tools.length > 0)
    )
      throw new Error(
        'Tool selections are not supported; use executionPlan for domain work',
      );

    normalizeVisionUnitInputs(parsed);

    const validated = IntentSchema.parse(parsed);

    if (!validated.needsClarification)
      validateDomainExecutionPlan(validated.executionPlan, domainCapabilities);

    return validated;
  } catch (error) {
    throw new Error('Intent classification produced invalid JSON', {
      cause: error,
    });
  }
}
