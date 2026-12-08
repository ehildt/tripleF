import { buildDomainWorkerPrompt } from '../domain-worker.prompt.js';
import type { TimedDomainWorkerPromptParams } from '../domain-worker.prompt.types.js';
import { buildFreshnessRules } from '../shared/freshness-rules.prompt.js';
import { QUERY_LANGUAGE_GUIDANCE } from '../shared/query-language.prompt.js';
import { STANDALONE_QUERY_RULES } from '../shared/standalone-query.prompt.js';

import { RESEARCH_WORKER_QUERY_GUIDANCE } from './research-query.prompt.js';

/** Build the ResearchAssistant prompt using only its task and enabled tools. */
export function buildResearchWorkerPrompt(params: TimedDomainWorkerPromptParams): string {
  return buildDomainWorkerPrompt({
    ...params,
    role: 'ResearchAssistant',
    instructions: `${buildFreshnessRules(params.currentTimestamp)}\n${STANDALONE_QUERY_RULES}\n${QUERY_LANGUAGE_GUIDANCE}\n${RESEARCH_WORKER_QUERY_GUIDANCE}`,
  });
}
