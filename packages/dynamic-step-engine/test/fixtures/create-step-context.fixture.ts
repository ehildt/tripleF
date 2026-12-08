import type { CreateStepContextFixtureOptions } from './create-step-context.fixture.types.ts';
import type { TestStepContext } from './test-step-engine.model.ts';

/** Build a complete execution context without casting partial fixtures. */
export function createStepContextFixture(options: CreateStepContextFixtureOptions = {}): TestStepContext {
  const abortController = options.abortController ?? new AbortController();

  return {
    requestId: options.requestId ?? 'request-1',
    activeDomains: [...(options.activeDomains ?? [])],
    steps: new Map(options.steps ?? [['prepare', { status: 'idle' }]]),
    done: options.done ?? false,
    doneReason: options.doneReason,
    abortSignal: abortController.signal,
    events: [...(options.events ?? [])],
  };
}
