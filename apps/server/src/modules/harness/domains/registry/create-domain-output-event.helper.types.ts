import type { DomainOutputEvent } from '@triplef/agent/schemas';

import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';

import type { DomainDefinition } from './domain-definition.model.js';

/** Input for deterministic request-local output-event creation. */
export interface CreateDomainOutputEventParams {
  /** Root request identity. */
  readonly requestId: string;
  /** Producer execution unit. */
  readonly unit: CompiledDomainUnit;
  /** Producer definition owning the output descriptor. */
  readonly definition: DomainDefinition;
  /** Successful validated producer result. */
  readonly result: HarnessDomainResult & { readonly status: 'done' };
  /** Caller-supplied event timestamp. */
  readonly occurredAt: string;
}

/** Parsed reference-only event returned by the helper. */
export type CreatedDomainOutputEvent = DomainOutputEvent;
