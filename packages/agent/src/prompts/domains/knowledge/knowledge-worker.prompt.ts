import { buildDomainWorkerPrompt } from '../domain-worker.prompt.js';
import type { DomainWorkerPromptParams } from '../domain-worker.prompt.types.js';

/** Build the KnowledgeAssistant prompt with encyclopedia continuation rules. */
export function buildKnowledgeWorkerPrompt(params: DomainWorkerPromptParams): string {
  return buildDomainWorkerPrompt({
    ...params,
    role: 'KnowledgeAssistant',
    instructions: `Search the enabled encyclopedia for the self-contained task. Use exact source URLs and continuation coordinates from search results when reading documents. Keep passages verbatim, do not invent sources, and do not access partition-scoped user memory unless that shared tool was explicitly inherited.`,
  });
}
