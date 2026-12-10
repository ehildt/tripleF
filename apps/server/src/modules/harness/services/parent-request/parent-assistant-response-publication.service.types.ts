import type { HarnessContext } from '../context/harness-context.types.js';

/** Current parent response and durable run identity used for optional publication. */
export interface PublishParentAssistantResponseParams {
  /** Parent context containing the validated final response and selected plan. */
  readonly ctx: HarnessContext;
  /** Current technical root identity fenced by the completion transaction. */
  readonly rootJobId: string;
  /** Current one-based durable run attempt. */
  readonly attempt: number;
  /** Stable run timestamp reused by identical parent-response replay. */
  readonly occurredAt: string;
}
