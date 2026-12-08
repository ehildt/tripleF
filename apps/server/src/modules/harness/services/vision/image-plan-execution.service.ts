import { Injectable } from '@nestjs/common';
import { VARIANT_NAMES, type VariantName } from '@triplef/agent/schemas';

import { SharpService } from '../../../sharp/services/sharp.service.js';
import type { HarnessContext } from '../context/harness-context.types.js';
import type {
  ExecutedImages,
  GenerateRequestedVariantsParams,
  ImagePlanPreparation,
  PrepareImagePlanParams,
} from '../vision/image-plan-execution.service.types.js';

/** Applies interpreted resize and variant decisions through Sharp. */
@Injectable()
export class ImagePlanExecutionService {
  constructor(private readonly sharpService: SharpService) {}

  /** Resize originals when planned and resolve the enabled initial variants. */
  async prepareImages(
    params: PrepareImagePlanParams,
  ): Promise<ImagePlanPreparation> {
    const { ctx, intent } = params;
    const hasImages = ctx.buffers.length > 0;
    const preprocessing = ctx.filters.preprocessing;
    let buffers = ctx.buffers;
    let processedMeta = ctx.processedMeta;

    if (hasImages && intent.plan.images?.resize !== false) {
      const resized = await this.sharpService.resizeImages(
        buffers,
        processedMeta,
        preprocessing,
      );
      buffers = resized.map((image) => image.buffer);
      processedMeta = resized.map((image) => image.meta);
    }

    const availableVariants = this.getAvailableVariants(ctx);
    const requestedVariants = (intent.plan.images?.variants ?? []).filter(
      (variant) => availableVariants.includes(variant),
    );

    return {
      buffers,
      processedMeta,
      availableVariants,
      requestedVariants,
    };
  }

  /** Generate the deduplicated enabled variants requested by plan and tools. */
  async generateRequestedVariants(
    params: GenerateRequestedVariantsParams,
  ): Promise<ExecutedImages> {
    const { ctx, preparation } = params;
    const requestedVariants = [
      ...new Set([
        ...preparation.requestedVariants,
        ...params.toolRequestedVariants,
      ]),
    ].filter((variant) => preparation.availableVariants.includes(variant));

    if (requestedVariants.length === 0 || preparation.buffers.length === 0) {
      return {
        buffers: preparation.buffers,
        processedMeta: preparation.processedMeta,
      };
    }

    const variantImages = await this.sharpService.generateVariants(
      preparation.buffers,
      preparation.processedMeta,
      requestedVariants,
      ctx.filters.preprocessing,
    );
    return {
      buffers: [
        ...preparation.buffers,
        ...variantImages.map((image) => image.buffer),
      ],
      processedMeta: [
        ...preparation.processedMeta,
        ...variantImages.map((image) => image.meta),
      ],
    };
  }

  private getAvailableVariants(ctx: HarnessContext): VariantName[] {
    const preprocessing = ctx.filters.preprocessing;
    if (!preprocessing?.enabled) return [];
    return VARIANT_NAMES.filter(
      (variant) => preprocessing.variants?.[variant] === true,
    );
  }
}
