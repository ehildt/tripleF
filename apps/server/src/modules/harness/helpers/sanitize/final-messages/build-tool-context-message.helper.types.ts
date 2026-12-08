import type { SourceContextResult } from '../../../services/sanitize/source-context.service.types.js';

import type { FinalMessageIntent } from './final-message-context.model.js';

/** Inputs for the single serialized tool-context system message. */
export interface BuildToolContextMessageParams {
  /** Presentation-related interpretation fields, when available. */
  intent?: FinalMessageIntent;
  /** Source-policy-approved media, citations, and supplemental context. */
  sources: SourceContextResult;
}
