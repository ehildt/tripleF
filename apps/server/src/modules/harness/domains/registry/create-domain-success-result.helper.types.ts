import type { DomainUsage } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessDomainEffects } from '../../services/execution/domain-result.model.js';

import type { DomainDefinition } from './domain-definition.model.js';
import type { DomainUnitContext } from './domain-unit-context.model.js';

/** Inputs for validating and referencing one domain's successful typed output. */
export interface CreateDomainSuccessResultParams<TOutput> {
  /** Isolated unit context used only for correlation. */
  readonly ctx: DomainUnitContext;
  /** Compiled execution unit being completed. */
  readonly unit: CompiledDomainUnit;
  /** Definition whose sole produced descriptor validates the output. */
  readonly definition: DomainDefinition;
  /** Raw tool results retained for the parent response worker. */
  readonly toolResults: ToolResult[];
  /** Provider-neutral usage collected for this execution. */
  readonly usage: DomainUsage;
  /** Typed domain-owned output to validate before creating a reference. */
  readonly output: TOutput;
  /** Optional server-only effects collected separately from the public output. */
  readonly effects?: HarnessDomainEffects;
}
