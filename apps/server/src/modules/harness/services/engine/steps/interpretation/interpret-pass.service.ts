import { Injectable } from '@nestjs/common';
import { SocketIOService } from '@triplef/socketio';

import { InterpretActionService } from '../../../../actions/interpret.action.js';
import type { InterpretResult } from '../../../../actions/interpret.action.types.js';
import { HARNESS_EVENT_TYPES } from '../../../../constants/harness-event-types.constant.js';
import { emitHarnessEvent } from '../../../../emitters/emit-harness-event.emitter.js';
import { resolveHarnessActivityLanguage } from '../../../../helpers/activity/harness-activity.helper.js';
import { createDomainAvailabilityRequest } from '../../../../helpers/planning/create-domain-availability-request.helper.js';
import type { HarnessContext } from '../../../context/harness-context.types.js';

import { DomainPlanRecordingService } from './domain-plan-recording.service.js';
import type { InterpretPassOptions } from './interpret-pass.service.types.js';

/** Executes classifier passes and owns their request-local callbacks and events. */
@Injectable()
export class InterpretPassService {
  constructor(
    private readonly interpretAction: InterpretActionService,
    private readonly io: SocketIOService,
    private readonly planRecording: DomainPlanRecordingService,
  ) {}

  async execute(
    ctx: HarnessContext,
    options: InterpretPassOptions = {},
  ): Promise<InterpretResult> {
    return this.interpretAction.execute({
      requestId: ctx.requestId,
      filters: ctx.filters,
      model: ctx.model,
      messages: ctx.request.messages,
      keepAlive: ctx.request.keep_alive,
      think: ctx.request.think,
      numCtx: ctx.request.options?.num_ctx,
      abortSignal: ctx.abortSignal,
      language: ctx.filters.language,
      ...createDomainAvailabilityRequest(ctx),
      ...(options.memoryProbe !== undefined
        ? { memoryProbe: options.memoryProbe }
        : {}),
      personaName: options.personaName,
      onIntent: (intent) => {
        ctx.outputs.intent = intent;
      },
      onDomainPlan: (plan) => this.planRecording.record(ctx, plan),
      onReasoningDelta: (delta) => this.emitReasoningDelta(ctx, delta),
    });
  }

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

  private async emitReasoningDelta(
    ctx: HarnessContext,
    reasoningDelta: string,
  ): Promise<void> {
    await emitHarnessEvent(
      this.io,
      ctx.event,
      ctx.roomId,
      ctx.requestId,
      HARNESS_EVENT_TYPES.delta,
      {
        template: ctx.outputs.intent?.template,
        channel: 'reasoning',
        text: reasoningDelta,
        language: resolveHarnessActivityLanguage(ctx),
      },
    );
  }
}
