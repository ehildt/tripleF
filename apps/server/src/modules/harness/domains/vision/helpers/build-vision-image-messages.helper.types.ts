import type { SourcesConfig } from '../../../../provider-overrides/configs/sources-config.adapter.js';
import type { DomainUnitContext } from '../../registry/domain-unit-context.model.js';
import type { VisionImageTask } from '../image-plan-execution.service.types.js';

/** Inputs for one isolated Vision image-response model call. */
export interface BuildVisionImageMessagesParams {
  /** Isolated Vision unit state and parent-selected model settings. */
  readonly ctx: DomainUnitContext;
  /** Validated describe/compare/OCR task. */
  readonly task: VisionImageTask;
  /** Fresh resized and variant image buffers in model order. */
  readonly buffers: Buffer[];
  /** Source policy forwarded to the existing content prompt builder. */
  readonly sources: SourcesConfig;
}
