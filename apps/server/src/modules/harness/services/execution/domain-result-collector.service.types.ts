import type { HarnessContext } from '../context/harness-context.types.js';

import type { DomainUnitExecutionRecord } from './domain-execution-record.model.js';

/** Input for one bounded parent-owned result merge. */
export interface CollectDomainResultsParams {
  /** Parent request receiving only successful explicit unit outputs. */
  readonly ctx: HarnessContext;
  /** Executed producer records keyed by unit ID. */
  readonly records: ReadonlyMap<string, DomainUnitExecutionRecord>;
}
