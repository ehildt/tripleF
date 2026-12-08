import { Injectable } from '@nestjs/common';
import { isImageTaskTemplate } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';
import { SocketIOService } from '@triplef/socketio';

import { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import { RespondActionService } from '../../../actions/respond.action.js';
import { HARNESS_EVENT_TYPES } from '../../../constants/harness-event-types.constant.js';
import { extractShopOffers } from '../../../domains/commerce/helpers/extract-shop-offers.helper.js';
import { extractImageSearchItems } from '../../../domains/media/helpers/extract-image-search-items.helper.js';
import { emitHarnessEvent } from '../../../emitters/emit-harness-event.emitter.js';
import {
  HARNESS_ACTIVITY_KEYS,
  resolveHarnessActivityLanguage,
} from '../../../helpers/activity/harness-activity.helper.js';
import {
  buildGalleryItems,
  limitLocalGalleryItems,
} from '../../../helpers/media/build-gallery-items.helper.js';
import type { GalleryItem } from '../../../helpers/media/build-gallery-items.helper.types.js';
import { dedupeGalleryItems } from '../../../helpers/media/dedupe-gallery-items.helper.js';
import { filterExistingGalleryItems } from '../../../helpers/media/filter-existing-gallery-items.helper.js';
import { mergeLocalImagesIntoResponseData } from '../../../helpers/respond/merge-local-images-into-response-data.helper.js';
import { parseResponseStats } from '../../../helpers/respond/parse-response-stats.helper.js';
import { reconcileDiscardedReferences } from '../../../helpers/respond/reconcile-discarded-references.helper.js';
import { recordShownMedia } from '../../../helpers/respond/record-shown-media.helper.js';
import { resolveRespondStatus } from '../../../helpers/respond/resolve-respond-status.helper.js';
import { ensureShopOffers } from '../../../helpers/sanitize/response/ensure-shop-offers.helper.js';
import { enforceAvailableMediaUrls } from '../../../helpers/tools/enforce-available-media-urls.helper.js';
import { HarnessContext } from '../../context/harness-context.types.js';
import { ShownMediaService } from '../../response/shown-media.service.js';
import { StepHandler } from '../harness-step.interface.js';

import { mapGalleryItemToRef } from './helpers/map-gallery-item-to-ref.helper.js';
import { mapVideoToAllowed } from './helpers/map-video-to-allowed.helper.js';

@Injectable()
export class RespondStepService implements StepHandler {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly respondAction: RespondActionService,
    private readonly io: SocketIOService,
    private readonly objectStorage: ObjectStorageService,
    private readonly shownMedia: ShownMediaService,
  ) {}

  /** Execute the tool-free primary Assistant role in the minimal dynamic plan. */
  executeAssistant(ctx: HarnessContext): Promise<void> {
    // Tool selection remains useful to interpretation, but no tool worker is
    // registered in Milestone 0 and the response must not claim otherwise.
    if (ctx.outputs.intent) ctx.outputs.intent.tools = [];
    return this.execute(ctx);
  }

  async execute(ctx: HarnessContext): Promise<void> {
    if (!ctx.outputs.intent)
      throw new Error('Missing interpret output — respond cannot run');

    const status = resolveRespondStatus(ctx);
    if (status) await this.emitStatus(ctx, status);

    const originalMeta = ctx.processedMeta.filter(
      (entry) => !entry.variant || entry.variant === 'original',
    );

    const galleryItems = await this.filterToExistingStorageObjects(
      ctx,
      dedupeGalleryItems(
        buildGalleryItems(
          ctx.sessionId,
          ctx.filters.conversationId,
          originalMeta,
        ),
      ),
    );

    const limitedGalleryItems = limitLocalGalleryItems(galleryItems, 3);

    // Image tasks (describe/compare/ocr): the response gallery is reference
    // images only — the downloaded/ingested cloud candidates. The user's own
    // uploaded images are already rendered as message attachments and must
    // never be offered or merged into the response gallery.
    const isImageTask = isImageTaskTemplate(ctx.outputs.intent.template);
    const responseGalleryItems = isImageTask
      ? limitedGalleryItems.filter((item) => item.source === 'cloud')
      : limitedGalleryItems;

    this.logger.info(RespondStepService.name, {
      msg: 'Preparing final response',
      requestId: ctx.requestId,
      step: 'respond',
      hasNewImages: ctx.hasNewImages,
      galleryItemCount: galleryItems.length,
      localItemCount: responseGalleryItems.filter(
        (item) => item.source === 'local',
      ).length,
      cloudItemCount: responseGalleryItems.filter(
        (item) => item.source === 'cloud',
      ).length,
      imageCount: ctx.processedMeta.length,
      originalImageCount: originalMeta.length,
    });

    // Announce the model call itself: the client shows the latest step beat
    // verbatim (reasoning no longer masks it), so the thinking phase needs
    // its own truthful label until the first content delta flips it to
    // "assembling".
    await this.emitStatus(ctx, HARNESS_ACTIVITY_KEYS.responding);

    const { content, data, inputTokens, outputTokens } =
      await this.respondAction.execute({
        requestId: ctx.requestId,
        intent: ctx.outputs.intent,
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
          ? (delta) => this.emitStreamDelta(ctx, delta, responseGalleryItems)
          : undefined,
        onReasoningDelta: ctx.stream
          ? (delta) => this.emitReasoningDelta(ctx, delta)
          : undefined,
        onJsonRetry: () =>
          void this.emitStatus(ctx, HARNESS_ACTIVITY_KEYS.refining),
      });

    const mediaCheckedData = this.applyResponseDataGuards(
      ctx,
      data,
      limitedGalleryItems,
      responseGalleryItems,
    );

    ctx.outputs.finalContent = content;
    ctx.outputs.finalData = mediaCheckedData;
    ctx.outputs.inputTokens = inputTokens;
    ctx.outputs.outputTokens = outputTokens;

    const shownMediaResult = await recordShownMedia(
      ctx,
      mediaCheckedData,
      responseGalleryItems,
      this.shownMedia,
    );
    if (shownMediaResult.recordedCount > 0) {
      this.logger.info(RespondStepService.name, {
        msg: 'Shown media recorded',
        requestId: ctx.requestId,
        step: 'respond',
        recordedCount: shownMediaResult.recordedCount,
      });
    }
    if (shownMediaResult.error) {
      this.logger.warn(RespondStepService.name, {
        msg: 'Shown media recording failed',
        requestId: ctx.requestId,
        step: 'respond',
        err: shownMediaResult.error,
      });
    }

    const stats = parseResponseStats(content);

    this.logger.info(RespondStepService.name, {
      msg: 'Response generated',
      requestId: ctx.requestId,
      step: 'respond',
      model: ctx.model,
      template: ctx.outputs.intent.template,
      inputTokens,
      outputTokens,
      length: content.length,
      contentPreview: content.slice(0, 500),
      parsedHeroImageUrl: stats.heroImageUrl,
      parsedHeroVideoUrl: stats.heroVideoUrl,
      parsedGalleryItemCount: stats.galleryItemCount,
      parsedVideoGalleryItemCount: stats.videoGalleryItemCount,
    });
  }

  /**
   * Post-generation data guards: merge uploaded images into the gallery
   * (non-image templates only), re-inject shop offers the model dropped, and
   * blank media URLs that did not come from verified tool results.
   */
  private applyResponseDataGuards(
    ctx: HarnessContext,
    data: Record<string, unknown> | undefined,
    limitedGalleryItems: GalleryItem[],
    responseGalleryItems: GalleryItem[],
  ): Record<string, unknown> | undefined {
    const isImageTask = isImageTaskTemplate(ctx.outputs.intent?.template ?? '');

    // Image tasks: the uploaded local images must never enter the response
    // gallery — they are visible as attachments and are not evidence. All
    // other templates still get their local uploads merged in.
    const mergedData = isImageTask
      ? data
      : mergeLocalImagesIntoResponseData(data, limitedGalleryItems);

    // Discard verdicts: a reference the model excluded must not also appear
    // as used media or a source — the discard wins. Image tasks additionally
    // enforce full coverage: every offered cloud candidate ends up either in
    // the gallery or in the discard aside, otherwise it silently vanishes
    // (the pool is visible in Files, so unaccounted entries break the count).
    const {
      data: dataWithDiscardVerdicts,
      removedGalleryCount,
      removedSourceCount,
      droppedDiscardCount,
      complementedCount,
    } = reconcileDiscardedReferences(
      mergedData,
      limitedGalleryItems
        .filter((item) => item.source === 'cloud')
        .map(mapGalleryItemToRef),
      isImageTask,
    );
    if (
      removedGalleryCount > 0 ||
      removedSourceCount > 0 ||
      droppedDiscardCount > 0 ||
      complementedCount > 0
    ) {
      this.logger.warn(RespondStepService.name, {
        msg: 'Discarded references applied',
        requestId: ctx.requestId,
        step: 'respond',
        removedGalleryCount,
        removedSourceCount,
        droppedDiscardCount,
        complementedCount,
      });
    }

    // Shop-offers guard: shopping results existed but the model dropped the
    // field — inject the extracted offers so the card never shows 0 stores.
    const withOffers = ensureShopOffers(
      dataWithDiscardVerdicts,
      ctx.outputs.intent?.template,
      extractShopOffers(ctx.outputs.toolResults),
    );
    if (withOffers !== dataWithDiscardVerdicts && withOffers) {
      this.logger.warn(RespondStepService.name, {
        msg: 'Shop offers injected from context',
        requestId: ctx.requestId,
        step: 'respond',
        offerCount: Array.isArray(withOffers.shopOffers)
          ? withOffers.shopOffers.length
          : 0,
      });
    }

    // Media membership enforcement: the model may only use URLs passed the
    // sanitize verification (or uploaded images) — everything else is blanked.
    // The video allow-list is the oEmbed-verified pool, never a raw re-extract
    // of tool results: a link the sanitize step rejected (or a provider-
    // corrupted one) must not sneak back in via a verbatim model echo. For
    // image tasks the local uploads are excluded from the allow-list, so any
    // user-image URL the model copied into the gallery is stripped.
    // Merge responses are exempt: their media URLs come from the conversation
    // history, i.e. answers that already passed this same check. With no fresh
    // media tools running, the allow-list would strip the merged galleries.
    const mediaCheckedData =
      ctx.outputs.intent?.template === 'merge'
        ? withOffers
        : enforceAvailableMediaUrls(
            withOffers,
            extractImageSearchItems(ctx.outputs.toolResults),
            (ctx.outputs.availableVideos ?? []).map(mapVideoToAllowed),
            responseGalleryItems.map((item) => item.imageUrl),
          );
    if (mediaCheckedData !== withOffers) {
      this.logger.warn(RespondStepService.name, {
        msg: 'Unverified media URLs blanked',
        requestId: ctx.requestId,
        step: 'respond',
        heroImageUrl: mediaCheckedData?.heroImageUrl === '',
        galleryItemCount: Array.isArray(mediaCheckedData?.galleryItems)
          ? mediaCheckedData.galleryItems.length
          : 0,
        heroVideoUrl: mediaCheckedData?.heroVideoUrl === '',
        videoGalleryItemCount: Array.isArray(
          mediaCheckedData?.videoGalleryItems,
        )
          ? mediaCheckedData.videoGalleryItems.length
          : 0,
      });
    }

    return mediaCheckedData;
  }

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

    if (existing.length !== items.length) {
      this.logger.info(RespondStepService.name, {
        msg: 'Dropped missing storage objects',
        requestId: ctx.requestId,
        step: 'respond',
        removedCount: items.length - existing.length,
      });
    }

    return existing;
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

  private async emitStreamDelta(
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
