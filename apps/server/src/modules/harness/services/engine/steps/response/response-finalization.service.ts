import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import type { GalleryItem } from '../../../../helpers/media/build-gallery-items.helper.types.js';
import { parseResponseStats } from '../../../../helpers/respond/parse-response-stats.helper.js';
import { recordShownMedia } from '../../../../helpers/respond/record-shown-media.helper.js';
import type { HarnessContext } from '../../../context/harness-context.types.js';
import { ShownMediaService } from '../../../response/shown-media.service.js';

import type { TerminalResponseResult } from './response-generation.service.types.js';

/** Stores terminal output, accumulates usage, and records rendered media. */
@Injectable()
export class ResponseFinalizationService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly shownMedia: ShownMediaService,
  ) {}

  async finalize(
    ctx: HarnessContext,
    result: TerminalResponseResult,
    responseGalleryItems: GalleryItem[],
  ): Promise<void> {
    const { content, data, inputTokens, outputTokens } = result;
    ctx.outputs.finalContent = content;
    ctx.outputs.finalData = data;
    if (inputTokens !== undefined) {
      ctx.outputs.inputTokens = (ctx.outputs.inputTokens ?? 0) + inputTokens;
    }
    if (outputTokens !== undefined) {
      ctx.outputs.outputTokens = (ctx.outputs.outputTokens ?? 0) + outputTokens;
    }

    const shownMediaResult = await recordShownMedia(
      ctx,
      data,
      responseGalleryItems,
      this.shownMedia,
    );
    if (shownMediaResult.recordedCount > 0) {
      this.logger.info(ResponseFinalizationService.name, {
        msg: 'Shown media recorded',
        requestId: ctx.requestId,
        step: 'respond',
        recordedCount: shownMediaResult.recordedCount,
      });
    }
    if (shownMediaResult.error) {
      this.logger.warn(ResponseFinalizationService.name, {
        msg: 'Shown media recording failed',
        requestId: ctx.requestId,
        step: 'respond',
        err: shownMediaResult.error,
      });
    }

    const stats = parseResponseStats(content);
    this.logger.info(ResponseFinalizationService.name, {
      msg: 'Response generated',
      requestId: ctx.requestId,
      step: 'respond',
      model: ctx.model,
      template: ctx.outputs.intent?.template,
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
}
