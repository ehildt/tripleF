import { Injectable } from '@nestjs/common';
import { SocketIOService } from '@triplef/socketio';

import { HARNESS_EVENT_TYPES } from '../../constants/harness-event-types.constant.js';
import { emitHarnessEvent } from '../../emitters/emit-harness-event.emitter.js';
import {
  HARNESS_ACTIVITY_KEYS,
  resolveHarnessActivityLanguage,
} from '../../helpers/activity/harness-activity.helper.js';
import type { ToolExecutionEvent } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { HarnessContext } from '../context/harness-context.types.js';

/** Owns non-terminal client notifications produced during domain execution. */
@Injectable()
export class DomainExecutionEventService {
  constructor(private readonly io: SocketIOService) {}

  /** Emit one domain-scoped tool lifecycle event and reviewing activity on success. */
  async emitTool(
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

  /** Emit bounded chart data for client-side buffering before the parent response. */
  async emitChart(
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

  /** Emit one localized non-terminal activity key. */
  async emitStatus(ctx: HarnessContext, key: string): Promise<void> {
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

  /** Emit an explicit Obsidian working-note binding change. */
  async emitObsidianWorkingNote(
    ctx: HarnessContext,
    path: string | null,
  ): Promise<void> {
    await emitHarnessEvent(
      this.io,
      ctx.event,
      ctx.roomId,
      ctx.requestId,
      HARNESS_EVENT_TYPES.obsidianWorkingNote,
      { conversationId: ctx.filters.conversationId, path },
    );
  }

  /** Emit a newly confirmed Obsidian conversation folder. */
  async emitObsidianConversationFolder(
    ctx: HarnessContext,
    path: string,
  ): Promise<void> {
    await emitHarnessEvent(
      this.io,
      ctx.event,
      ctx.roomId,
      ctx.requestId,
      HARNESS_EVENT_TYPES.obsidianConversationFolder,
      { conversationId: ctx.filters.conversationId, path },
    );
  }
}
