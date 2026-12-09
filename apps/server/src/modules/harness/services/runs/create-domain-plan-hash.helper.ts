import { createHash } from 'node:crypto';

import type { CompiledDomainPlan } from '../../helpers/planning/compile-domain-plan.helper.types.js';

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
  const canonical = JSON.stringify(normalized, (_key, value: unknown) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
      return value;

    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, record[key]]),
    );
  });

  return createHash('sha256').update(canonical).digest('hex');
}
