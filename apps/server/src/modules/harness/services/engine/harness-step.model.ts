import type { StepExecutionContract } from '@triplef/dynamic-step-engine';

import type { HarnessContext } from '../context/harness-context.types.js';

import type { AssistantId, StepId } from './harness-step.types.js';

/** Application binding shared by the harness registry, handlers, and engine. */
export type HarnessStepContract = StepExecutionContract<
  StepId,
  AssistantId,
  string,
  'clarification',
  HarnessContext
>;
