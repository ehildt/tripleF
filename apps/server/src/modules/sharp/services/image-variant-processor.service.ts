import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import sharp, { Sharp } from 'sharp';

import type { FastifyMultipartMeta } from '../../harness/dtos/harness-job.dto.js';
import { VARIANT_DESCRIPTIONS } from '../constants/sharp.constants.js';
import { PreprocessedImage, SharpOptions } from '../dtos/sharp-options.dto.js';
import { buildVariantMeta } from '../helpers/build-variant-meta.helper.js';
import type { Variant, VariantPipeline } from '../types/image-variant.types.js';

@Injectable()
export class ImageVariantProcessor {
  constructor(private readonly logger: CoreLoggerService) {}

  /**
   * Execute a variant pipeline and package the result with metadata.
   */
  async process(
    basePipeline: Sharp,
    meta: FastifyMultipartMeta,
    variant: Variant,
    pipeline: VariantPipeline,
  ): Promise<PreprocessedImage> {
    const processed = pipeline(basePipeline.clone());
    const outputBuffer = await processed.png().toBuffer();

    return {
      buffer: outputBuffer,
      meta: buildVariantMeta(meta, variant),
      variant,
      description: VARIANT_DESCRIPTIONS[variant] ?? variant,
    };
  }

  /**
   * Create a simple original variant with just resize.
   * On failure, returns the raw buffer as a last resort fallback.
   */
  async createOriginal(
    buffer: Buffer,
    meta: FastifyMultipartMeta,
    resize: Required<SharpOptions>['resize'],
  ): Promise<PreprocessedImage> {
    try {
      const processed = await sharp(buffer)
        .resize({
          width: resize.maxWidth ?? undefined,
          height: resize.maxHeight ?? undefined,
          withoutEnlargement: resize.withoutEnlargement,
          fit: 'inside',
        })
        .png()
        .toBuffer();

      return {
        buffer: processed,
        meta: {
          ...meta,
          type: 'image/png',
          variant: 'original',
        },
        variant: 'original',
        description: 'original',
      };
    } catch (error) {
      this.logger.error(ImageVariantProcessor.name, {
        msg: 'Failed to process original image',
        err: error instanceof Error ? error : new Error(String(error)),
        imageName: meta.name,
      });

      return {
        buffer,
        meta: {
          ...meta,
          variant: 'original',
        },
        variant: 'original',
        description: 'original',
      };
    }
  }
}
