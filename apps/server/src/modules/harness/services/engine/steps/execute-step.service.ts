import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { SocketIOService } from '@triplef/socketio';

import { HARNESS_EVENT_TYPES } from '../../../constants/harness-event-types.constant.js';
import { emitHarnessEvent } from '../../../emitters/emit-harness-event.emitter.js';
import {
  HARNESS_ACTIVITY_KEYS,
  resolveHarnessActivityLanguage,
} from '../../../helpers/activity/harness-activity.helper.js';
import type { ToolExecutionEvent } from '../../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import { HarnessContext } from '../../context/harness-context.types.js';
import { ExecuteWorkflowService } from '../../execution/execute-workflow.service.js';
import { StepHandler } from '../harness-step.interface.js';

@Injectable()
export class ExecuteStepService implements StepHandler {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly executeWorkflow: ExecuteWorkflowService,
    private readonly io: SocketIOService,
  ) {}

  async execute(ctx: HarnessContext): Promise<void> {
    if (!ctx.outputs.intent)
      throw new Error('Missing interpret output — execute cannot run');

    const status = this.resolveExecuteStatus(ctx);
    if (status) await this.emitStatus(ctx, status);

    const result = await this.executeWorkflow.execute({
      ctx,
      onToolEvent: (event) => void this.emitToolEvent(ctx, event),
      onChartData: (toolName, chartData) =>
        void this.emitChartData(ctx, toolName, chartData),
    });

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

    if (result.obsidianWorkingNotePath !== undefined) {
      await emitHarnessEvent(
        this.io,
        ctx.event,
        ctx.roomId,
        ctx.requestId,
        HARNESS_EVENT_TYPES.obsidianWorkingNote,
        {
          conversationId: ctx.filters.conversationId,
          path: result.obsidianWorkingNotePath ?? null,
        },
      );
    }

    if (result.obsidianConversationFolder !== undefined) {
      await emitHarnessEvent(
        this.io,
        ctx.event,
        ctx.roomId,
        ctx.requestId,
        HARNESS_EVENT_TYPES.obsidianConversationFolder,
        {
          conversationId: ctx.filters.conversationId,
          path: result.obsidianConversationFolder,
        },
      );
    }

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

  /**
   * Announce planning, not a source the model has not touched yet. Actual
   * memory, knowledge-base, web, and media work is named by tool-start events.
   */
  private resolveExecuteStatus(ctx: HarnessContext): string | undefined {
    const hasTools = ctx.outputs.selectedPlan.some(
      (unit) => unit.activation === 'classifier' && unit.domain !== 'vision',
    );
    if (hasTools) return HARNESS_ACTIVITY_KEYS.choosingAction;
    if (ctx.buffers.length > 0 || ctx.processedMeta.length > 0)
      return HARNESS_ACTIVITY_KEYS.analyzingImages;
    return undefined;
  }

  private async emitToolEvent(
    ctx: HarnessContext,
    event: ToolExecutionEvent,
  ): Promise<void> {
    await emitHarnessEvent(
      this.io,
      ctx.event,
      ctx.roomId,
      ctx.requestId,
      HARNESS_EVENT_TYPES.toolCall,
      {
        template: ctx.outputs.intent?.template,
        name: event.name,
        unitId: event.unitId,
        domain: event.domain,
        category: event.category,
        query: event.query,
        input: event.input,
        status: event.status,
        language: resolveHarnessActivityLanguage(ctx),
      },
    );
    if (event.status === 'done')
      await this.emitStatus(ctx, HARNESS_ACTIVITY_KEYS.reviewingResults);
  }

  /**
   * Stream large chart data (OHLCV, technical series) to the client right
   * after the tool runs, tagged with the same request/session/conversation
   * ids. The client buffers it and reveals it once the respond step starts
   * streaming — the model never sees the raw series.
   */
  private async emitChartData(
    ctx: HarnessContext,
    toolName: string,
    chartData: unknown,
  ): Promise<void> {
    await emitHarnessEvent(
      this.io,
      ctx.event,
      ctx.roomId,
      ctx.requestId,
      HARNESS_EVENT_TYPES.chart,
      {
        template: ctx.outputs.intent?.template,
        toolName,
        data: chartData,
      },
    );
  }

  private async emitStatus(ctx: HarnessContext, key: string): Promise<void> {
    await emitHarnessEvent(
      this.io,
      ctx.event,
      ctx.roomId,
      ctx.requestId,
      HARNESS_EVENT_TYPES.activity,
      {
        template: ctx.outputs.intent?.template,
        key,
        language: resolveHarnessActivityLanguage(ctx),
      },
    );
  }
}
