import type { IntentResult, VariantName } from '@triplef/agent/schemas';

import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';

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
  /** Enabled variants requested directly by the interpreted image plan. */
  requestedVariants: VariantName[];
};

/** Input for resizing images and resolving the initial variant plan. */
export type PrepareImagePlanParams = {
  /** Request context supplying images and preprocessing configuration. */
  ctx: HarnessContext;
  /** Validated interpretation containing the image plan. */
  intent: IntentResult;
};

/** Input for adding model-requested variants after research completes. */
export type GenerateRequestedVariantsParams = {
  /** Request context supplying preprocessing configuration. */
  ctx: HarnessContext;
  /** Images and variant plan prepared before research. */
  preparation: ImagePlanPreparation;
  /** Additional enabled variants requested through research tools. */
  toolRequestedVariants: VariantName[];
};
