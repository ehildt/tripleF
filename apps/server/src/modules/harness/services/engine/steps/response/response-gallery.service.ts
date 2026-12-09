import { Injectable } from '@nestjs/common';
import { isImageTaskTemplate } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';

import { ObjectStorageService } from '../../../../../object-storage/services/object-storage.service.js';
import {
  buildGalleryItems,
  limitLocalGalleryItems,
} from '../../../../helpers/media/build-gallery-items.helper.js';
import type { GalleryItem } from '../../../../helpers/media/build-gallery-items.helper.types.js';
import { dedupeGalleryItems } from '../../../../helpers/media/dedupe-gallery-items.helper.js';
import { filterExistingGalleryItems } from '../../../../helpers/media/filter-existing-gallery-items.helper.js';
import type { HarnessContext } from '../../../context/harness-context.types.js';

import type { ResponseGallery } from './response-gallery.service.types.js';

/** Prepares verified local and cloud media available to the final response. */
@Injectable()
export class ResponseGalleryService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  async prepare(ctx: HarnessContext): Promise<ResponseGallery> {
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
    const limitedItems = limitLocalGalleryItems(galleryItems, 3);

    // Uploaded images are already rendered as attachments for image tasks;
    // only downloaded cloud candidates belong in their response gallery.
    const responseItems = isImageTaskTemplate(
      ctx.outputs.intent?.template ?? '',
    )
      ? limitedItems.filter((item) => item.source === 'cloud')
      : limitedItems;

    this.logger.info(ResponseGalleryService.name, {
      msg: 'Preparing final response',
      requestId: ctx.requestId,
      step: 'respond',
      hasNewImages: ctx.hasNewImages,
      galleryItemCount: galleryItems.length,
      localItemCount: responseItems.filter((item) => item.source === 'local')
        .length,
      cloudItemCount: responseItems.filter((item) => item.source === 'cloud')
        .length,
      imageCount: ctx.processedMeta.length,
      originalImageCount: originalMeta.length,
    });
    return { limitedItems, responseItems };
  }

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
      this.logger.info(ResponseGalleryService.name, {
        msg: 'Dropped missing storage objects',
        requestId: ctx.requestId,
        step: 'respond',
        removedCount: items.length - existing.length,
      });
    }
    return existing;
  }
}
