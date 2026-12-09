import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import { HARNESS_ACTIVITY_KEYS } from '../../../helpers/activity/harness-activity.helper.js';
import { HarnessContext } from '../../context/harness-context.types.js';
import { DomainExecutionEventService } from '../../execution/domain-execution-event.service.js';
import { ExecuteWorkflowService } from '../../execution/execute-workflow.service.js';
import { StepHandler } from '../harness-step.interface.js';

@Injectable()
export class ExecuteStepService implements StepHandler {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly executeWorkflow: ExecuteWorkflowService,
    private readonly events: DomainExecutionEventService,
  ) {}

  async execute(ctx: HarnessContext): Promise<void> {
    if (!ctx.outputs.intent)
      throw new Error('Missing interpret output — execute cannot run');

    const status = this.resolveExecuteStatus(ctx);
    if (status) await this.events.emitStatus(ctx, status);

    const outcome = await this.executeWorkflow.execute({ ctx });

    if (outcome.status === 'waiting') {
      ctx.suspension = 'domain-children';
      ctx.done = true;
      return;
    }

    const result = outcome.result;

    ctx.buffers = result.buffers;
    ctx.processedMeta = result.processedMeta;
    ctx.outputs.toolResults = result.toolResults;
    ctx.outputs.domainResults = result.domainResults;
    ctx.outputs.domainEvents = result.domainEvents;
    ctx.outputs.obsidianClarification = result.obsidianClarification;

    if (result.visionContent) {
      ctx.outputs.visionContent = result.visionContent;
      ctx.outputs.visionData = result.visionData;
    }

    if (result.obsidianWorkingNotePath !== undefined)
      await this.events.emitObsidianWorkingNote(
        ctx,
        result.obsidianWorkingNotePath,
      );

    if (result.obsidianConversationFolder !== undefined)
      await this.events.emitObsidianConversationFolder(
        ctx,
        result.obsidianConversationFolder,
      );

    if (result.inputTokens || result.outputTokens) {
      ctx.outputs.inputTokens =
        (ctx.outputs.inputTokens ?? 0) + (result.inputTokens ?? 0);
      ctx.outputs.outputTokens =
        (ctx.outputs.outputTokens ?? 0) + (result.outputTokens ?? 0);
    }

    this.logger.info(ExecuteStepService.name, {
      msg: 'Domain units executed',
      requestId: ctx.requestId,
      step: 'execute',
      model: ctx.model,
      imageCount: ctx.buffers.length,
      imageHashes: ctx.processedMeta.map((entry) => entry.hash),
      toolCount: result.toolResults.length,
      domainResultCount: result.domainResults.length,
      domainEventCount: result.domainEvents.length,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
    });
  }

  /** Announce planning, not a source the model has not touched yet. */
  private resolveExecuteStatus(ctx: HarnessContext): string | undefined {
    const hasTools = ctx.outputs.selectedPlan.some(
      (unit) => unit.activation === 'classifier' && unit.domain !== 'vision',
    );

    if (hasTools) return HARNESS_ACTIVITY_KEYS.choosingAction;

    if (ctx.buffers.length > 0 || ctx.processedMeta.length > 0)
      return HARNESS_ACTIVITY_KEYS.analyzingImages;

    return undefined;
  }
}
