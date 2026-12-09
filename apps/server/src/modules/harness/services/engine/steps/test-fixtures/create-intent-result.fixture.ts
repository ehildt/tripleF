import type { IntentResult } from '@triplef/agent/schemas';

/** Creates a complete validated intent with overridable test-specific fields. */
export function createIntentResult(
  overrides: Partial<IntentResult> = {},
): IntentResult {
  return {
    template: 'text',
    prompt: 'default',
    tools: [],
    getDate: true,
    imageCount: 0,
    videoCount: 0,
    reasoning: '',
    contextSummary: '',
    needsClarification: false,
    language: 'en',
    contentLanguages: [],
    contentCreator: '',
    executionPlan: [],
    plan: {},
    ...overrides,
  };
}
