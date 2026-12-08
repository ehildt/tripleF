import { buildDomainWorkerPrompt } from '../domain-worker.prompt.js';
import type { TimedDomainWorkerPromptParams } from '../domain-worker.prompt.types.js';
import { buildFreshnessRules } from '../shared/freshness-rules.prompt.js';
import { STANDALONE_QUERY_RULES } from '../shared/standalone-query.prompt.js';

import { COMMERCE_PRODUCT_QUERY_GUIDANCE } from './commerce-query.prompt.js';

/** Build the CommerceAssistant prompt with product and offer query policy. */
export function buildCommerceWorkerPrompt(params: TimedDomainWorkerPromptParams): string {
  return buildDomainWorkerPrompt({
    ...params,
    role: 'CommerceAssistant',
    instructions: `${buildFreshnessRules(params.currentTimestamp)}\n${STANDALONE_QUERY_RULES}\n${COMMERCE_PRODUCT_QUERY_GUIDANCE}`,
  });
}
