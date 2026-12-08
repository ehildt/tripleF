import type { IntentDomainCapability } from '@triplef/agent/prompts';
import type { DomainExecutionPlan } from '@triplef/agent/schemas';

import { assertDomainPlanAcyclic } from './assert-domain-plan-acyclic.helper.js';

/** Reject untrusted graph semantics before any selected unit is materialized. */
export function validateDomainExecutionPlan(
  plan: DomainExecutionPlan,
  capabilities: readonly IntentDomainCapability[],
): void {
  const enabledDomains = new Set(
    capabilities.map((capability) => capability.domain),
  );
  const units = new Map<string, DomainExecutionPlan[number]>();

  for (const unit of plan) {
    if (!enabledDomains.has(unit.domain))
      throw new Error(`Domain is not enabled: ${unit.domain}`);

    if (units.has(unit.id))
      throw new Error(`Duplicate domain execution unit ID: ${unit.id}`);

    if (new Set(unit.dependsOn).size !== unit.dependsOn.length)
      throw new Error(`Duplicate dependency on unit: ${unit.id}`);

    if (unit.dependsOn.includes(unit.id))
      throw new Error(`Domain execution unit depends on itself: ${unit.id}`);

    units.set(unit.id, unit);
  }

  for (const unit of plan) {
    for (const dependency of unit.dependsOn) {
      if (!units.has(dependency))
        throw new Error(
          `Unknown dependency "${dependency}" for domain execution unit "${unit.id}"`,
        );
    }
  }

  assertDomainPlanAcyclic(plan);
}
