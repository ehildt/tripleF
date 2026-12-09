import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import { HARNESS_ACTIVITY_KEYS } from '../../../helpers/activity/harness-activity.helper.js';
import type { HarnessContext } from '../../context/harness-context.types.js';
import { DomainPlanRepository } from '../../runs/domain-plan.repository.js';
import { StepHandler } from '../harness-step.interface.js';

import { ClarificationLocalizationService } from './interpretation/clarification-localization.service.js';
import { ClarificationResolutionService } from './interpretation/clarification-resolution.service.js';
import { IntentPolicyService } from './interpretation/intent-policy.service.js';
import { InterpretMemoryContextService } from './interpretation/interpret-memory-context.service.js';
import { InterpretPassService } from './interpretation/interpret-pass.service.js';

/** Coordinates classification, clarification recovery, and final intent state. */
@Injectable()
export class InterpretStepService implements StepHandler {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly interpretPass: InterpretPassService,
    private readonly memoryContext: InterpretMemoryContextService,
    private readonly clarificationResolution: ClarificationResolutionService,
    private readonly intentPolicy: IntentPolicyService,
    private readonly clarificationLocalization: ClarificationLocalizationService,
    private readonly plans: DomainPlanRepository,
  ) {}

  async execute(ctx: HarnessContext): Promise<void> {
    await this.interpretPass.emitStatus(
      ctx,
      HARNESS_ACTIVITY_KEYS.understanding,
    );

    const personaName = await this.memoryContext.resolvePersonaName(ctx);
    let result = await this.interpretPass.execute(ctx, { personaName });

    // A reference that looks ambiguous in the transcript alone is often
    // resolvable from what the user previously told the assistant.
    if (result.intent.needsClarification) {
      const resolved = await this.clarificationResolution.resolve(
        ctx,
        result.intent,
        personaName,
      );

      if (resolved)
        result = {
          intent: resolved.intent,
          inputTokens: (result.inputTokens ?? 0) + (resolved.inputTokens ?? 0),
          outputTokens:
            (result.outputTokens ?? 0) + (resolved.outputTokens ?? 0),
        };
    }

    const { intent } = result;
    this.intentPolicy.apply(ctx, intent);

    if (intent.needsClarification && intent.clarificationQuestion)
      intent.clarificationQuestion =
        await this.clarificationLocalization.localize(
          ctx,
          intent.clarificationQuestion,
          intent.language ?? undefined,
        );

    ctx.outputs.intent = intent;
    ctx.outputs.inputTokens = result.inputTokens;
    ctx.outputs.outputTokens = result.outputTokens;

    const { rootJobId, runAttempt, inputHash } = ctx;

    if (!rootJobId || runAttempt === undefined || !inputHash)
      throw new Error('Harness run identity is missing during interpretation');

    await this.plans.persistPlan({
      requestId: ctx.requestId,
      rootJobId,
      attempt: runAttempt,
      plan: {
        units: ctx.outputs.selectedPlan,
        dependencies: ctx.outputs.domainDependencies,
        subscriptions: ctx.outputs.domainSubscriptions,
      },
      interpretation: {
        inputHash,
        intent,
        ...(result.inputTokens === undefined
          ? {}
          : { inputTokens: result.inputTokens }),
        ...(result.outputTokens === undefined
          ? {}
          : { outputTokens: result.outputTokens }),
      },
    });

    if (intent.needsClarification && intent.clarificationQuestion) {
      this.logger.info(InterpretStepService.name, {
        msg: 'Model asked a clarifying question',
        requestId: ctx.requestId,
        step: 'interpret',
        clarificationQuestion: intent.clarificationQuestion,
        language: intent.language,
        template: intent.template,
      });
      ctx.done = true;
      ctx.doneReason = 'clarification';
      return;
    }

    this.logger.info(InterpretStepService.name, {
      msg: 'Intent finalized',
      requestId: ctx.requestId,
      step: 'interpret',
      language: intent.language,
      template: intent.template,
      prompt: intent.prompt,
      tools: intent.tools,
      contextSummary: intent.contextSummary,
      needsClarification: intent.needsClarification,
    });
  }
}
