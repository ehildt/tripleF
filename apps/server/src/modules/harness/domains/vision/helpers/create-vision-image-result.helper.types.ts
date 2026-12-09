import type {
  DomainUsage,
  VisionProcessedMedia,
  VisionResult,
} from '@triplef/agent/schemas';

import type { VisionImageResponseResult } from '../vision-image-response.service.types.js';

/** Image operations supported by the typed Vision response lane. */
export type VisionImageOperation = VisionImageResponseResult['operation'];

/** Response subtype associated with one image operation. */
export type VisionImageResponseFor<TOperation extends VisionImageOperation> =
  Extract<VisionImageResponseResult, { operation: TOperation }>;

/** Public output subtype associated with one image operation. */
export type VisionImageResultFor<TOperation extends VisionImageOperation> =
  Extract<VisionResult, { operation: TOperation }>;

/** Inputs for constructing one discriminated Vision image handoff. */
export interface CreateVisionImageResultParams<
  TOperation extends VisionImageOperation = VisionImageOperation,
> {
  /** Validated operation-specific model response. */
  readonly response: VisionImageResponseFor<TOperation>;
  /** Serializable stored-media references produced by this unit. */
  readonly processedMedia: VisionProcessedMedia[];
  /** Total planning and response usage. */
  readonly usage: DomainUsage;
}
