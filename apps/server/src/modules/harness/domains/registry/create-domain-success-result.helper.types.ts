import type { DomainUsage } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';

import type { DomainDefinition } from './domain-definition.model.js';

/** Inputs for validating and referencing one domain's successful typed output. */
export interface CreateDomainSuccessResultParams<TOutput> {
  /** Current request-local context used only for correlation. */
  readonly ctx: HarnessContext;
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
}
