import { type PrepareStepFunction, pruneMessages, type ToolSet } from 'ai';

/** Create follow-up step policy that relaxes tool choice and prunes reasoning. */
export function createPrepareStep(toolChoice?: 'required' | 'auto'): PrepareStepFunction<ToolSet> {
  return (options) => {
    if (options.steps.length === 0) return {};

    return {
      ...(!toolChoice ? { toolChoice: 'auto' as const } : {}),
      messages: pruneMessages({
        messages: options.messages,
        reasoning: 'all',
      }),
    };
  };
}
