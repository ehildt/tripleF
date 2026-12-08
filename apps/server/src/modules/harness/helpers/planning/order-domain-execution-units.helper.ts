import type {
  DomainExecutionPlan,
  DomainExecutionUnit,
} from '@triplef/agent/schemas';

/** Return validated proposals in stable dependency order without mutating the proposal. */
export function orderDomainExecutionUnits(
  plan: DomainExecutionPlan,
): DomainExecutionUnit[] {
  const remaining = [...plan];
  const ordered: DomainExecutionUnit[] = [];
  const orderedIds = new Set<string>();

  while (remaining.length > 0) {
    const nextIndex = remaining.findIndex((unit) =>
      unit.dependsOn.every((dependency) => orderedIds.has(dependency)),
    );

    if (nextIndex < 0)
      throw new Error('Domain execution plan contains a dependency cycle');

    const [unit] = remaining.splice(nextIndex, 1);
    ordered.push(unit);
    orderedIds.add(unit.id);
  }

  return ordered;
}
