import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';
import type { DomainUnitExecutionRecord } from '../../services/execution/domain-execution-record.model.js';

import type { DomainDefinition } from './domain-definition.model.js';

/** Parent state and compiled consumer data used to create an isolated unit context. */
export interface CreateDomainUnitContextParams {
  /** Parent request state read but never exposed directly to the worker. */
  readonly parent: HarnessContext;
  /** Consumer execution unit. */
  readonly unit: CompiledDomainUnit;
  /** Consumer domain definition. */
  readonly definition: DomainDefinition;
  /** Already completed required producer records. */
  readonly records: ReadonlyMap<string, DomainUnitExecutionRecord>;
}
