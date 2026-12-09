import type { DomainUnitContext } from '../../registry/domain-unit-context.model.js';

import type { BuildVisionFileUrl } from './build-vision-tasks.helper.types.js';

/** Inputs for mapping fresh processed metadata to stored-media references. */
export interface MapVisionProcessedMediaParams {
  /** Isolated unit state used to locate the original attachment. */
  readonly ctx: DomainUnitContext;
  /** Fresh processed metadata produced by this unit. */
  readonly entries: DomainUnitContext['processedMeta'];
  /** Storage URL construction supplied by the application boundary. */
  readonly buildFileUrl: BuildVisionFileUrl;
}
