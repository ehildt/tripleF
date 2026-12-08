import { buildDomainWorkerPrompt } from '../domain-worker.prompt.js';
import type { TimedDomainWorkerPromptParams } from '../domain-worker.prompt.types.js';
import { buildFreshnessRules } from '../shared/freshness-rules.prompt.js';
import { STANDALONE_QUERY_RULES } from '../shared/standalone-query.prompt.js';

import { FINANCE_MARKET_QUERY_GUIDANCE } from './finance-query.prompt.js';

/** Build the FinanceAssistant prompt with market-data and chart-source policy. */
export function buildFinanceWorkerPrompt(params: TimedDomainWorkerPromptParams): string {
  return buildDomainWorkerPrompt({
    ...params,
    role: 'FinanceAssistant',
    instructions: `${buildFreshnessRules(params.currentTimestamp)}\n${STANDALONE_QUERY_RULES}\n${FINANCE_MARKET_QUERY_GUIDANCE}`,
  });
}
