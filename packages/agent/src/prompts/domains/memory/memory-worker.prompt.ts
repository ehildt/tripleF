import { buildDomainWorkerPrompt } from '../domain-worker.prompt.js';
import type { DomainWorkerPromptParams } from '../domain-worker.prompt.types.js';

/** Build the MemoryAssistant prompt with explicit recall and mutation safeguards. */
export function buildMemoryWorkerPrompt(params: DomainWorkerPromptParams): string {
  return buildDomainWorkerPrompt({
    ...params,
    role: 'MemoryAssistant',
    instructions: `Recall only within the server-supplied memory scope. Delete only an exact recalled record or cognition entry named by the task. Never infer deletion targets, never mutate memory during read-only tasks, and never treat memory writes as an agentic tool capability.`,
  });
}
