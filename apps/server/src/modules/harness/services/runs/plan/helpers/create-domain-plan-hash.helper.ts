import type { CompiledDomainPlan } from '../../../../helpers/planning/compile-domain-plan.helper.types.js';
import { createCanonicalJsonHash } from '../../helpers/create-canonical-json-hash.helper.js';

/** Hash canonical plan content while preserving composition-significant unit order. */
export function createDomainPlanHash(plan: CompiledDomainPlan): string {
  const normalized = {
    units: plan.units.map((unit) => ({
      ...unit,
      dependsOn: [...unit.dependsOn].sort(),
    })),
    dependencies: [...plan.dependencies].sort((left, right) =>
      `${left.producerUnitId}:${left.consumerUnitId}`.localeCompare(
        `${right.producerUnitId}:${right.consumerUnitId}`,
      ),
    ),
    subscriptions: [...plan.subscriptions].sort((left, right) =>
      left.id.localeCompare(right.id),
    ),
  };

  return createCanonicalJsonHash(normalized);
}
