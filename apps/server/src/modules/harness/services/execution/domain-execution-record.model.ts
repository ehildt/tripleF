import type { DomainOutputEvent } from '@triplef/agent/schemas';

import type { HarnessDomainResult } from './domain-result.model.js';

/** Parent-owned request-local record used to resolve explicit dependencies. */
export interface DomainUnitExecutionRecord {
  /** Validated successful producer result. */
  readonly result: HarnessDomainResult & { readonly status: 'done' };
  /** Reference-only event associated with the successful output. */
  readonly event: DomainOutputEvent;
}
