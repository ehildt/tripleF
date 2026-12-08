import type { DomainExecutionPlan } from '@triplef/agent/schemas';

/** Reject any dependency cycle using iterative Kahn traversal without recursion. */
export function assertDomainPlanAcyclic(plan: DomainExecutionPlan): void {
  const remainingDependencies = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  const ready: string[] = [];

  for (const unit of plan) {
    remainingDependencies.set(unit.id, unit.dependsOn.length);
    if (unit.dependsOn.length === 0) ready.push(unit.id);
    for (const dependency of unit.dependsOn) {
      const consumers = dependents.get(dependency) ?? [];
      consumers.push(unit.id);
      dependents.set(dependency, consumers);
    }
  }

  let visited = 0;
  for (let index = 0; index < ready.length; index++) {
    const unitId = ready[index];
    visited++;
    for (const dependent of dependents.get(unitId) ?? []) {
      const remaining = remainingDependencies.get(dependent)! - 1;
      remainingDependencies.set(dependent, remaining);
      if (remaining === 0) ready.push(dependent);
    }
  }

  if (visited !== plan.length)
    throw new Error('Domain execution plan contains a dependency cycle');
}
