import type { ChartDataHandler } from '../../helpers/execute/wrap-tools-with-chart-streaming.helper.types.js';
import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';
import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';

import type {
  DomainAvailability,
  DomainAvailabilityRequest,
} from './domain-availability.model.js';
import type { DomainDefinition } from './domain-definition.model.js';

/** One domain registration, including definitions whose typed worker migration is pending. */
export interface DomainRegistration {
  /** Co-located declarative domain definition. */
  readonly definition: DomainDefinition;
  /** Resolve effective configuration and request enablement without model calls. */
  resolveAvailability(request?: DomainAvailabilityRequest): DomainAvailability;
  /** Present only on registrations with a real typed executor. */
  readonly execute?: DomainWorker['execute'];
}

/** Parameters for one request-local domain execution; never serialized into queue payloads. */
export interface DomainWorkerExecutionParams {
  /** Current request-local parent context; isolated unit state is added in 1D. */
  readonly ctx: HarnessContext;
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
