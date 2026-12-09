import type { HarnessContext } from '../../context/harness-context.types.js';

/** Parameters for restoring durable unit records into one request-local parent. */
export interface RestoreHarnessDomainResultsParams {
  /** Rebuilt parent context with request identity, scope, and restored plan. */
  readonly ctx: HarnessContext;
  /** Optional compact values returned by direct BullMQ children. */
  readonly receipts?: readonly unknown[];
}
