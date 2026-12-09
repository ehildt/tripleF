import { Injectable } from '@nestjs/common';
import type { IntentResult } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';

import type { InterpretResult } from '../../../../actions/interpret.action.types.js';
import type { HarnessContext } from '../../../context/harness-context.types.js';

import { InterpretMemoryContextService } from './interpret-memory-context.service.js';
import { InterpretPassService } from './interpret-pass.service.js';

/** Gives an ambiguous classifier result one memory-informed resolution pass. */
@Injectable()
export class ClarificationResolutionService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly memoryContext: InterpretMemoryContextService,
    private readonly interpretPass: InterpretPassService,
  ) {}

  async resolve(
    ctx: HarnessContext,
    firstPass: IntentResult,
    personaName?: string,
  ): Promise<InterpretResult | undefined> {
    const probe = await this.memoryContext.createProbe(ctx, firstPass);
    if (!probe) return undefined;

    let result: InterpretResult;
    try {
      result = await this.interpretPass.execute(ctx, {
        memoryProbe: probe.section,
        personaName,
      });
    } catch (error) {
      // A failed second pass must not turn a clarification into a hard error.
      this.logger.warn(ClarificationResolutionService.name, {
        msg: 'Memory-probe reinterpretation failed; keeping clarification',
        requestId: ctx.requestId,
        step: 'interpret',
        err: error instanceof Error ? error : new Error(String(error)),
      });
      return undefined;
    }

    if (result.intent.needsClarification) {
      this.logger.info(ClarificationResolutionService.name, {
        msg: 'Memory probe did not resolve ambiguity',
        requestId: ctx.requestId,
        step: 'interpret',
        probeHits: probe.factHitCount,
      });
      return undefined;
    }

    this.logger.info(ClarificationResolutionService.name, {
      msg: 'Ambiguity resolved from memory probe',
      requestId: ctx.requestId,
      step: 'interpret',
      probeHits: probe.factHitCount,
      template: result.intent.template,
    });
    return result;
  }
}
