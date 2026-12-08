import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import type { StepRegistrySnapshot } from '@triplef/dynamic-step-engine';
import { StepEngineService } from '@triplef/dynamic-step-engine';

import { resolveErrorMessage } from '../../helpers/errors/resolve-error-message.helper.js';
import type { HarnessContext } from '../context/harness-context.types.js';

import type { HarnessStepContract } from './harness-step.model.js';
import type { StepId } from './harness-step.types.js';
import { HarnessStepRegistryService } from './harness-step-registry.service.js';

/** Composition boundary for engine execution and harness-owned error handling. */
@Injectable()
export class HarnessStepEngineService {
  private readonly engine: StepEngineService<HarnessStepRegistryService>;

  constructor(
    private readonly logger: CoreLoggerService,
    stepRegistryService: HarnessStepRegistryService,
  ) {
    this.engine = new StepEngineService(stepRegistryService);
  }

  /** Preserve the harness's non-throwing step-failure and DLQ contract. */
  async run(ctx: HarnessContext): Promise<void> {
    try {
      await this.engine.run(ctx);
    } catch (error) {
      // Registry/catalog defects retain their existing exception behavior; only
      // step failures marked by the library become user-facing terminal errors.
      if (ctx.doneReason !== 'error') throw error;
      ctx.done = true;
      ctx.error = resolveErrorMessage(error);

      const failedStep =
        [...ctx.steps].find(([, state]) => state.status === 'error')?.[0] ??
        'engine';

      this.logger.error(HarnessStepEngineService.name, {
        msg: 'Harness step failed',
        requestId: ctx.requestId,
        step: failedStep,
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  /** Delegate terminal-state inspection to the composed engine. */
  isFinished(ctx: HarnessContext): boolean {
    return this.engine.isFinished(ctx);
  }

  /** Delegate dependency-aware selection to the composed engine. */
  selectNext(
    ctx: HarnessContext,
    registry: StepRegistrySnapshot<HarnessStepContract>,
  ): StepId | undefined {
    return this.engine.selectNext(ctx, registry);
  }

  /** Delegate direct execution to the composed engine. */
  async execute(
    stepId: StepId,
    ctx: HarnessContext,
    registry: StepRegistrySnapshot<HarnessStepContract>,
  ): Promise<void> {
    return this.engine.execute(stepId, ctx, registry);
  }
}
