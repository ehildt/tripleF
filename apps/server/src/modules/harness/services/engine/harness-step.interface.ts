import type { RegisteredStepHandler } from '@triplef/dynamic-step-engine';

import type { HarnessStepContract } from './harness-step.model.js';

/** Harness application binding of the reusable registry handler contract. */
export type StepHandler = RegisteredStepHandler<HarnessStepContract>;
