import type { CompiledDomainPlan } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';

/** Input for post-interpretation Vision routing. */
export interface RouteVisionUnitsParams {
  /** Parent request state used only to compile attachment work. */
  readonly ctx: HarnessContext;
  /** Server-compiled classifier and reactive plan. */
  readonly plan: CompiledDomainPlan;
}
