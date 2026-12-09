import { Injectable } from '@nestjs/common';
import { SocketIOService } from '@triplef/socketio';

import { HARNESS_EVENT_TYPES } from '../../../../constants/harness-event-types.constant.js';
import { emitHarnessEvent } from '../../../../emitters/emit-harness-event.emitter.js';
import { resolveHarnessActivityLanguage } from '../../../../helpers/activity/harness-activity.helper.js';
import type { GalleryItem } from '../../../../helpers/media/build-gallery-items.helper.types.js';
import type { HarnessContext } from '../../../context/harness-context.types.js';

/** Emits response activity, reasoning, and content through the existing socket lane. */
@Injectable()
export class ResponseEventService {
  constructor(private readonly io: SocketIOService) {}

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

  async emitReasoningDelta(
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

  async emitStreamDelta(
    ctx: HarnessContext,
    delta: string,
    galleryItems: GalleryItem[],
  ): Promise<void> {
    await emitHarnessEvent(
      this.io,
      ctx.event,
      ctx.roomId,
      ctx.requestId,
      HARNESS_EVENT_TYPES.delta,
      {
        template: ctx.outputs.intent?.template,
        channel: 'content',
        text: delta,
        images: galleryItems,
        language: resolveHarnessActivityLanguage(ctx),
      },
    );
  }
}
