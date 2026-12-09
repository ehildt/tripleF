import type { ChartDataHandler } from '../../helpers/execute/wrap-tools-with-chart-streaming.helper.types.js';
import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';

import type {
  DomainAvailability,
  DomainAvailabilityRequest,
} from './domain-availability.model.js';
import type { DomainDefinition } from './domain-definition.model.js';
import type { DomainUnitContext } from './domain-unit-context.model.js';

/** One domain registration; parent-only definitions deliberately omit execution. */
export interface DomainRegistration {
  /** Co-located declarative domain definition. */
  readonly definition: DomainDefinition;
  /** Resolve effective configuration and request enablement without model calls. */
  resolveAvailability(request?: DomainAvailabilityRequest): DomainAvailability;
  /** Present only on registrations with a real executable worker. */
  readonly execute?: DomainWorker['execute'];
}

/** Parameters for one request-local domain execution; never serialized into queue payloads. */
export interface DomainWorkerExecutionParams {
  /** Isolated request-local unit state; the mutable parent context is never exposed. */
  readonly ctx: DomainUnitContext;
  /** Server-compiled execution unit containing the self-contained task. */
  readonly unit: CompiledDomainUnit;
  /** Optional client-facing tool lifecycle observer. */
  readonly onToolEvent?: ToolExecutionEventHandler;
  /** Optional chart observer for bounded Finance output references. */
  readonly onChartData?: ChartDataHandler;
}

/** Executable domain worker with a real typed result mapper. */
export interface DomainWorker<TOutput = unknown> extends DomainRegistration {
  /** Execute one unit and retain raw tool results beside its validated output. */
  execute(
    params: DomainWorkerExecutionParams,
  ): Promise<HarnessDomainResult<TOutput>>;
}
