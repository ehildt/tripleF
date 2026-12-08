/** Templates whose purpose requires the full conversation transcript. */
export const FULL_HISTORY_TEMPLATES = new Set([
  'summary',
  'evaluation',
  'merge',
]);

/** Maximum message count treated as short enough to pass through unchanged. */
export const PASSTHROUGH_MAX_MESSAGES = 6;
