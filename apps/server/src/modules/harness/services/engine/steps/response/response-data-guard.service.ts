import { Injectable } from '@nestjs/common';
import { isImageTaskTemplate } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';

import { extractShopOffers } from '../../../../domains/commerce/helpers/extract-shop-offers.helper.js';
import { extractImageSearchItems } from '../../../../domains/media/helpers/extract-image-search-items.helper.js';
import type { GalleryItem } from '../../../../helpers/media/build-gallery-items.helper.types.js';
import { mergeLocalImagesIntoResponseData } from '../../../../helpers/respond/merge-local-images-into-response-data.helper.js';
import { reconcileDiscardedReferences } from '../../../../helpers/respond/reconcile-discarded-references.helper.js';
import { ensureShopOffers } from '../../../../helpers/sanitize/response/ensure-shop-offers.helper.js';
import { enforceAvailableMediaUrls } from '../../../../helpers/tools/enforce-available-media-urls.helper.js';
import type { HarnessContext } from '../../../context/harness-context.types.js';
import { mapGalleryItemToRef } from '../helpers/map-gallery-item-to-ref.helper.js';
import { mapVideoToAllowed } from '../helpers/map-video-to-allowed.helper.js';

/** Applies response-owned data integrity and verified-media policy. */
@Injectable()
export class ResponseDataGuardService {
  constructor(private readonly logger: CoreLoggerService) {}

  apply(
    ctx: HarnessContext,
    data: Record<string, unknown> | undefined,
    limitedGalleryItems: GalleryItem[],
    responseGalleryItems: GalleryItem[],
  ): Record<string, unknown> | undefined {
    const isImageTask = isImageTaskTemplate(ctx.outputs.intent?.template ?? '');
    const mergedData = isImageTask
      ? data
      : mergeLocalImagesIntoResponseData(data, limitedGalleryItems);

    // A discarded reference cannot simultaneously appear as used media or a
    // source. Image tasks also require every cloud candidate to be accounted for.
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
      this.logger.warn(ResponseDataGuardService.name, {
        msg: 'Discarded references applied',
        requestId: ctx.requestId,
        step: 'respond',
        removedGalleryCount,
        removedSourceCount,
        droppedDiscardCount,
        complementedCount,
      });
    }

    const withOffers = ensureShopOffers(
      dataWithDiscardVerdicts,
      ctx.outputs.intent?.template,
      extractShopOffers(ctx.outputs.toolResults),
    );
    if (withOffers !== dataWithDiscardVerdicts && withOffers) {
      this.logger.warn(ResponseDataGuardService.name, {
        msg: 'Shop offers injected from context',
        requestId: ctx.requestId,
        step: 'respond',
        offerCount: Array.isArray(withOffers.shopOffers)
          ? withOffers.shopOffers.length
          : 0,
      });
    }

    // Merge responses reuse historical media that already passed this guard.
    // Other responses may only reference sanitize-verified or uploaded media.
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
      this.logger.warn(ResponseDataGuardService.name, {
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
}
