import { Injectable } from '@nestjs/common';
import { isImageTaskTemplate } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';
import { SocketIOService } from '@triplef/socketio';

import { ObjectStorageService } from '../../../object-storage/services/object-storage.service.js';
import { HARNESS_EVENT_TYPES } from '../../constants/harness-event-types.constant.js';
import { emitHarnessEvent } from '../../emitters/emit-harness-event.emitter.js';
import {
  buildGalleryItems,
  limitLocalGalleryItems,
} from '../../helpers/media/build-gallery-items.helper.js';
import type { GalleryItem } from '../../helpers/media/build-gallery-items.helper.types.js';
import { extractImageCountFromToolResults } from '../../helpers/media/extract-image-count-from-tool-results.helper.js';
import { extractVideoCountFromToolResults } from '../../helpers/media/extract-video-count-from-tool-results.helper.js';
import { filterExistingGalleryItems } from '../../helpers/media/filter-existing-gallery-items.helper.js';
import { buildConversationCompletionMetadata } from '../../helpers/respond/build-conversation-completion-metadata.helper.js';
import { HarnessContext } from '../context/harness-context.types.js';
import { mapStreamMeta } from '../helpers/map-stream-meta.helper.js';
import { resolveHarnessRunStatus } from '../runs/lifecycle/helpers/resolve-harness-run-status.helper.js';
import type { HarnessTerminalRunStatus } from '../runs/lifecycle/helpers/resolve-harness-run-status.helper.types.js';

import { resolveFinalContentError } from './helpers/resolve-final-content-error.helper.js';

@Injectable()
export class HarnessChatStreamingService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly io: SocketIOService,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  /**
   * Gallery items point at object-storage objects that may have been deleted
   * since the meta was recorded. Stat each object and drop the dead ones.
   */
  private async filterToExistingStorageObjects(
    ctx: HarnessContext,
    items: GalleryItem[],
  ): Promise<GalleryItem[]> {
    const conversationId = ctx.filters.conversationId;
    if (!ctx.sessionId || !conversationId || items.length === 0) return items;

    const existing = await filterExistingGalleryItems(items, (hash) =>
      this.objectStorage.objectExists(ctx.sessionId!, conversationId, hash),
    );

    if (existing.length !== items.length)
      this.logger.info(HarnessChatStreamingService.name, {
        msg: 'Dropped missing storage objects',
        requestId: ctx.requestId,
        step: 'stream',
        removedCount: items.length - existing.length,
      });

    return existing;
  }

  async streamResult(
    ctx: HarnessContext,
    terminalStatus?: HarnessTerminalRunStatus,
  ): Promise<void> {
    const status =
      terminalStatus ??
      resolveHarnessRunStatus(ctx.doneReason, false, ctx.outputs.finalContent);

    // Socket.IO cancellation already acknowledges the request on cancel_result.
    // The resolved outcome suppresses completion/failure during cancellation races.
    if (status === 'cancelled') return;

    if (status === 'failed') {
      const reason =
        ctx.doneReason === 'error'
          ? ctx.error || 'An unexpected error occurred'
          : (resolveFinalContentError(ctx.outputs.finalContent) ??
            'An unexpected error occurred');
      await emitHarnessEvent(
        this.io,
        ctx.event,
        ctx.roomId,
        ctx.requestId,
        HARNESS_EVENT_TYPES.failed,
        { reason },
      );
      return;
    }

    if (ctx.doneReason === 'clarification') {
      await emitHarnessEvent(
        this.io,
        ctx.event,
        ctx.roomId,
        ctx.requestId,
        HARNESS_EVENT_TYPES.completed,
        {
          template: 'text',
          result: ctx.outputs.intent!.clarificationQuestion,
        },
      );
      return;
    }

    const originalMeta = ctx.processedMeta.filter(
      (entry) => !entry.variant || entry.variant === 'original',
    );

    const images = limitLocalGalleryItems(
      await this.filterToExistingStorageObjects(
        ctx,
        buildGalleryItems(
          ctx.sessionId,
          ctx.filters.conversationId,
          originalMeta,
        ),
      ),
      3,
    );

    // Image tasks (describe/compare/ocr): the response gallery is reference
    // images only — the user's own uploaded images are already visible as
    // message attachments and must never reach the client gallery/lightbox.
    const template = ctx.outputs.intent?.template ?? 'text';
    const responseImages = isImageTaskTemplate(template)
      ? images.filter((item) => item.source === 'cloud')
      : images;

    const metaForStream = images.map(mapStreamMeta);
    const conversation = buildConversationCompletionMetadata({
      intent: ctx.outputs.intent,
      filters: ctx.filters,
    });

    this.logger.info(HarnessChatStreamingService.name, {
      msg: 'Stream harness result',
      requestId: ctx.requestId,
      step: 'stream',
      sessionId: ctx.sessionId,
      hasNewImages: ctx.hasNewImages,
      template,
      imageCount: ctx.processedMeta.length,
      originalImageCount: originalMeta.length,
      galleryItemCount: images.length,
      // Curated pools (what the respond model and the client fallback
      // actually saw) — not the raw tool results, whose count would mask
      // exactly the pool shrinkage this log is meant to debug.
      availableImageCount: ctx.outputs.availableImages?.length ?? 0,
      availableVideoCount: ctx.outputs.availableVideos?.length ?? 0,
      toolResultImageCount: extractImageCountFromToolResults(
        ctx.outputs.toolResults,
      ),
      toolResultVideoCount: extractVideoCountFromToolResults(
        ctx.outputs.toolResults,
      ),
    });

    // The guarded response data (media membership enforced, shop offers
    // merged, local images injected) is authoritative for every mode —
    // stream and non-stream alike. Without it a non-streamed response
    // would reach the client as the raw, pre-guard model JSON.
    const streamPayload = {
      template,
      result: ctx.stream ? undefined : ctx.outputs.finalContent,
      data: ctx.outputs.finalData,
      images: responseImages,
      toolResults: ctx.outputs.toolResults,
      meta: metaForStream,
      prompt: ctx.lastUserPrompt,
      ...(conversation ? { conversation } : {}),
      usage: {
        promptEvalCount: ctx.outputs.inputTokens,
        evalCount: ctx.outputs.outputTokens,
      },
    };

    this.logger.info(HarnessChatStreamingService.name, {
      msg: 'Emitting final payload',
      requestId: ctx.requestId,
      step: 'stream',
      hasPromptEvalCount: streamPayload.usage.promptEvalCount != null,
      hasEvalCount: streamPayload.usage.evalCount != null,
      hasData: streamPayload.data != null,
      resultLength: streamPayload.result?.length ?? 0,
    });

    await emitHarnessEvent(
      this.io,
      ctx.event,
      ctx.roomId,
      ctx.requestId,
      HARNESS_EVENT_TYPES.completed,
      streamPayload,
    );
  }
}
