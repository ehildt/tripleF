import { Injectable } from '@nestjs/common';
import type {
  RequestStepRegistryOptions,
  StepRegistrationInput,
  StepRegistryReader,
  StepRegistrySnapshot,
} from '@triplef/dynamic-step-engine';
import { StepRegistryService } from '@triplef/dynamic-step-engine';

import type { HarnessStepContract } from './harness-step.model.js';

/** Nest-facing composition boundary bound to the harness execution contract. */
@Injectable()
export class HarnessStepRegistryService implements StepRegistryReader<HarnessStepContract> {
  private readonly registry = new StepRegistryService<HarnessStepContract>();

  /** Register one harness-owned core or domain step. */
  addStep(registration: StepRegistrationInput<HarnessStepContract>): this {
    this.registry.addStep(registration);
    return this;
  }

  /** Materialize an isolated request snapshot through the composed registry. */
  createRequestRegistry(
    options: RequestStepRegistryOptions<HarnessStepContract> = {},
  ): StepRegistrySnapshot<HarnessStepContract> {
    return this.registry.createRequestRegistry(options);
  }
}
