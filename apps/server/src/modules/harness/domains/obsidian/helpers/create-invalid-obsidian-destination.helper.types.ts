/** Tool-visible rejection returned for an out-of-scope autonomous destination. */
export interface InvalidObsidianDestination {
  /** Signals that the tool did not execute the requested operation. */
  ok: false;
  /** Stable machine-readable destination violation code. */
  code: 'invalid_path';
  /** Model-facing explanation of the allowed destination scope. */
  message: string;
  /** Normalized rejected path, when one was supplied. */
  path: string | undefined;
}
