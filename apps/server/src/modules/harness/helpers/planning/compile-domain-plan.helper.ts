import type {
  CompiledDomainPlan,
  CompileDomainPlanParams,
} from './compile-domain-plan.helper.types.js';
import { compileExplicitDomainPlan } from './compile-explicit-domain-plan.helper.js';
import { deriveReactiveDomainConsumers } from './derive-reactive-domain-consumers.helper.js';

/** Materialize validated proposals and compatible reactive consumers without executing them. */
export function compileDomainPlan(
  params: CompileDomainPlanParams,
): CompiledDomainPlan {
  if (params.clarification || params.plan.length === 0)
    return { units: [], dependencies: [], subscriptions: [] };

  const explicitPlan = compileExplicitDomainPlan(params);
  const reactivePlan = deriveReactiveDomainConsumers({
    requestId: params.requestId,
    explicitPlan,
    capabilities: params.capabilities,
  });

  return {
    units: [...explicitPlan.units, ...reactivePlan.units],
    dependencies: [...explicitPlan.dependencies, ...reactivePlan.dependencies],
    subscriptions: [
      ...explicitPlan.subscriptions,
      ...reactivePlan.subscriptions,
    ],
  };
}
