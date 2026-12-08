import type { FinalMessageIntent } from './final-message-context.model.js';

/** Inputs for response-template-specific media usage instructions. */
export interface BuildMediaInstructionsParams {
  /** Presentation-related interpretation fields, when available. */
  intent?: FinalMessageIntent;
  /** Number of primary-language image candidates. */
  imageCount: number;
  /** Number of primary-language video candidates. */
  videoCount: number;
  /** Maximum requested/default images in the response. */
  imageTargetCount: number;
  /** Maximum requested/default videos in the response. */
  videoTargetCount: number;
}
