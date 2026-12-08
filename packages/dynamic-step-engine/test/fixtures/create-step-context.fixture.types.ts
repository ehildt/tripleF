import type { StepState } from '../../src/dynamic-step-engine/step-execution.model.ts';

import type { TestDomain, TestStepContext, TestStepId } from './test-step-engine.model.ts';

/** Explicit overrides supported by the complete test-context factory. */
export interface CreateStepContextFixtureOptions {
  /** Request correlation ID; defaults to `request-1`. */
  requestId?: string;
  /** Domain registries activated for the request; defaults to none. */
  activeDomains?: TestDomain[];
  /** Pre-seeded lifecycle state; defaults to one idle `prepare` step. */
  steps?: ReadonlyArray<readonly [TestStepId, StepState]>;
  /** Existing terminal marker; defaults to false. */
  done?: boolean;
  /** Optional terminal reason copied without narrowing or unsafe casts. */
  doneReason?: TestStepContext['doneReason'];
  /** Controller supplying the context's cancellation signal. */
  abortController?: AbortController;
  /** Existing handler execution history; defaults to an empty list. */
  events?: TestStepId[];
}
