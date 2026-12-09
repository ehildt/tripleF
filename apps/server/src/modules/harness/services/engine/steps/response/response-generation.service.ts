import { Injectable } from '@nestjs/common';
import { isImageTaskTemplate } from '@triplef/agent/schemas';

import { RespondActionService } from '../../../../actions/respond.action.js';
import { HARNESS_ACTIVITY_KEYS } from '../../../../helpers/activity/harness-activity.helper.js';
import type { GalleryItem } from '../../../../helpers/media/build-gallery-items.helper.types.js';
import type { HarnessContext } from '../../../context/harness-context.types.js';

import { ResponseEventService } from './response-event.service.js';
import type { TerminalResponseResult } from './response-generation.service.types.js';

/** Selects and executes the single terminal response-production lane. */
@Injectable()
export class ResponseGenerationService {
  constructor(
    private readonly respondAction: RespondActionService,
    private readonly events: ResponseEventService,
  ) {}

  async generate(
    ctx: HarnessContext,
    responseGalleryItems: GalleryItem[],
  ): Promise<TerminalResponseResult> {
    const intent = ctx.outputs.intent;
    if (!intent) {
      throw new Error('Missing interpret output — respond cannot run');
    }

    const visionContent = ctx.outputs.visionContent;
    if (isImageTaskTemplate(intent.template) && !visionContent) {
      throw new Error('Image response requires a validated Vision unit output');
    }
    return visionContent
      ? this.packageVisionResponse(ctx, visionContent, responseGalleryItems)
      : this.executeModelResponse(ctx, responseGalleryItems);
  }

  private async packageVisionResponse(
    ctx: HarnessContext,
    content: string,
    responseGalleryItems: GalleryItem[],
  ): Promise<TerminalResponseResult> {
    if (ctx.stream) {
      await this.events.emitStreamDelta(ctx, content, responseGalleryItems);
    }
    return { content, data: ctx.outputs.visionData };
  }

  private executeModelResponse(
    ctx: HarnessContext,
    responseGalleryItems: GalleryItem[],
  ): Promise<TerminalResponseResult> {
    const intent = ctx.outputs.intent;
    if (!intent) {
      throw new Error('Missing interpret output — respond cannot run');
    }
    return this.respondAction.execute({
      requestId: ctx.requestId,
      intent,
      messages: ctx.request.messages,
      availableImages: responseGalleryItems,
      model: ctx.model,
      keepAlive: ctx.request.keep_alive,
      numCtx: ctx.request.options?.num_ctx,
      think: ctx.request.think,
      stream: ctx.stream,
      abortSignal: ctx.abortSignal,
      language: ctx.filters.language,
      onTextDelta: ctx.stream
        ? (delta) =>
            this.events.emitStreamDelta(ctx, delta, responseGalleryItems)
        : undefined,
      onReasoningDelta: ctx.stream
        ? (delta) => this.events.emitReasoningDelta(ctx, delta)
        : undefined,
      onJsonRetry: () =>
        void this.events.emitStatus(ctx, HARNESS_ACTIVITY_KEYS.refining),
    });
  }
}
