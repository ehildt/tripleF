import type {
  SelectStepHistoryParams,
  StepHistorySelection,
} from './select-step-history.helper.types.js';
import {
  FULL_HISTORY_TEMPLATES,
  PASSTHROUGH_MAX_MESSAGES,
} from './step-history.constant.js';

/**
 * Select which conversation history a downstream step (execute/respond)
 * sees. The interpret step already derived a query-focused contextSummary
 * from the full transcript, so downstream steps only need the raw
 * conversation when it is short, when the template recaps it, or — for
 * free-form chat — the last exchange to keep the tone. Everything else is
 * replaced by the contextSummary carried in the step's system prompt.
 */
export function selectStepHistory(
  params: SelectStepHistoryParams,
): StepHistorySelection {
  const { messages, template, preserveFullHistory } = params;

  if (
    preserveFullHistory ||
    messages.length <= PASSTHROUGH_MAX_MESSAGES ||
    (template != null && FULL_HISTORY_TEMPLATES.has(template))
  ) {
    return { messages, mode: 'full' };
  }

  const latestUser = messages.findLast((m) => m.role === 'user');
  if (!latestUser) return { messages: [], mode: 'derived' };

  if (template === 'text') {
    const lastAssistant = messages.findLast((m) => m.role === 'assistant');
    return {
      messages: lastAssistant ? [lastAssistant, latestUser] : [latestUser],
      mode: 'derived',
    };
  }

  return { messages: [latestUser], mode: 'derived' };
}
