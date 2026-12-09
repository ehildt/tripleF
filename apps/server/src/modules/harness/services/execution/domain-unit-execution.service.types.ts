import type { ChartDataHandler } from '../../helpers/execute/wrap-tools-with-chart-streaming.helper.types.js';
import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../context/harness-context.types.js';

import type { DomainUnitExecutionRecord } from './domain-execution-record.model.js';

/** Input for one explicitly activated isolated unit. */
export interface ExecuteDomainUnitParams {
  /** Mutable parent request state, retained only by this parent-side service. */
  readonly parent: HarnessContext;
  /** Explicit required unit in compiler order. */
  readonly unit: CompiledDomainUnit;
  /** Already completed producers available for exact-version input resolution. */
  readonly records: ReadonlyMap<string, DomainUnitExecutionRecord>;
  /** Client-facing tool lifecycle observer. */
  readonly onToolEvent?: ToolExecutionEventHandler;
  /** Client-facing bounded chart observer. */
  readonly onChartData?: ChartDataHandler;
}
