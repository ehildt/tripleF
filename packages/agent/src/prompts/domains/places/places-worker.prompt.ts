import { buildDomainWorkerPrompt } from '../domain-worker.prompt.js';
import type { TimedDomainWorkerPromptParams } from '../domain-worker.prompt.types.js';
import { buildFreshnessRules } from '../shared/freshness-rules.prompt.js';
import { QUERY_LANGUAGE_GUIDANCE } from '../shared/query-language.prompt.js';
import { STANDALONE_QUERY_RULES } from '../shared/standalone-query.prompt.js';

import { PLACES_WORKER_QUERY_GUIDANCE } from './places-query.prompt.js';

/** Build the PlacesAssistant prompt with local-search and review policy. */
export function buildPlacesWorkerPrompt(params: TimedDomainWorkerPromptParams): string {
  return buildDomainWorkerPrompt({
    ...params,
    role: 'PlacesAssistant',
    instructions: `${buildFreshnessRules(params.currentTimestamp)}\n${STANDALONE_QUERY_RULES}\n${QUERY_LANGUAGE_GUIDANCE}\n${PLACES_WORKER_QUERY_GUIDANCE}`,
  });
}
