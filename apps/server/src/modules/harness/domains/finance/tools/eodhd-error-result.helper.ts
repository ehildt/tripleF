import { EodhdRateLimitError } from '../../../../stock-data/providers/eodhd/eodhd-client.js';

import type { EodhdErrorResult } from './eodhd-error-result.helper.types.js';

/** Normalize an EODHD failure into a tool result the model can surface. */
export function eodhdErrorResult(err: unknown): EodhdErrorResult {
  if (err instanceof EodhdRateLimitError)
    return { error: err.message, rateLimited: true };

  return {
    error: err instanceof Error ? err.message : String(err),
    rateLimited: false,
  };
}
