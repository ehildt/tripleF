import type { CompiledDomainPlan } from '../../../helpers/planning/compile-domain-plan.helper.types.js';

/** Remove excluded visual producers without leaving dangling consumer edges. */
export function excludeVisionUnits(
  plan: CompiledDomainPlan,
): CompiledDomainPlan {
  const excluded = new Set(
    plan.units
      .filter((unit) => unit.domain === 'vision')
      .map((unit) => unit.id),
  );

  return {
    units: plan.units
      .filter((unit) => !excluded.has(unit.id))
      .map((unit) => ({
        ...unit,
        dependsOn: unit.dependsOn.filter((id) => !excluded.has(id)),
      })),
    dependencies: plan.dependencies.filter(
      (dependency) =>
        !excluded.has(dependency.producerUnitId) &&
        !excluded.has(dependency.consumerUnitId),
    ),
    subscriptions: plan.subscriptions.filter(
      (subscription) =>
        !excluded.has(subscription.producerUnitId) &&
        !excluded.has(subscription.consumerUnitId),
    ),
  };
}
