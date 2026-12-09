import type { VariantName, VisionTask } from '@triplef/agent/schemas';

import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

/** Image-only Vision task accepted by preprocessing and model execution. */
export type VisionImageTask = Extract<
  VisionTask,
  { operation: 'describe' | 'compare' | 'ocr' }
>;

/** Image buffers and metadata produced by an execute-phase image operation. */
export type ExecutedImages = {
  /** Image bytes in the order supplied to downstream model calls. */
  buffers: Buffer[];
  /** Metadata aligned with the image buffers. */
  processedMeta: FastifyMultipartMeta[];
};

/** Resized images and the variant plan available to research tools. */
export type ImagePlanPreparation = ExecutedImages & {
  /** Variants enabled by the effective preprocessing configuration. */
  availableVariants: VariantName[];
  /** Enabled variants requested directly by the typed Vision task. */
  requestedVariants: VariantName[];
};

/** Input for resizing images and resolving the initial variant plan. */
export type PrepareImagePlanParams = {
  /** Isolated Vision context supplying fresh images and preprocessing settings. */
  ctx: DomainUnitContext;
  /** Validated image task containing server-approved preprocessing requirements. */
  task: VisionImageTask;
};

/** Input for adding model-requested variants after research completes. */
export type GenerateRequestedVariantsParams = {
  /** Isolated Vision context supplying preprocessing configuration. */
  ctx: DomainUnitContext;
  /** Images and variant plan prepared before research. */
  preparation: ImagePlanPreparation;
  /** Additional enabled variants requested through Vision tools. */
  toolRequestedVariants: VariantName[];
};
