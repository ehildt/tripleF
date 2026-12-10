import { DomainExecutionUnitSchema } from '@triplef/agent/schemas';

import type { CompiledDomainPlan } from '../../../../helpers/planning/compile-domain-plan.helper.types.js';

import type { RestoreDomainPlanParams } from './restore-domain-plan.helper.types.js';

/** Reconstruct the immutable plan without reclassification or storage mutation. */
export function restoreDomainPlan(
  params: RestoreDomainPlanParams,
): CompiledDomainPlan {
  const dependencies = [...params.dependencies].sort((left, right) =>
    `${left.producerUnitId}:${left.consumerUnitId}`.localeCompare(
      `${right.producerUnitId}:${right.consumerUnitId}`,
    ),
  );

  const units = [...params.units]
    .sort((left, right) => left.position - right.position)
    .map((unit) => {
      if (
        params.units.some(
          (candidate) =>
            candidate.unitId !== unit.unitId &&
            candidate.position === unit.position,
        )
      )
        throw new Error(
          `Duplicate persisted domain plan position ${unit.position}`,
        );

      const persisted = DomainExecutionUnitSchema.parse({
        id: unit.unitId,
        domain: unit.domain,
        task: unit.task,
        dependsOn: dependencies
          .filter((dependency) => dependency.consumerUnitId === unit.unitId)
          .map((dependency) => dependency.producerUnitId),
        ...(unit.input === null ? {} : { input: unit.input }),
      });
      return {
        ...persisted,
        required: unit.required,
        activation: unit.activation,
      };
    });

  return {
    units,
    dependencies: dependencies.map((dependency) => ({
      producerUnitId: dependency.producerUnitId,
      consumerUnitId: dependency.consumerUnitId,
      required: dependency.required,
    })),
    subscriptions: [...params.subscriptions]
      .sort((left, right) =>
        left.subscriptionId.localeCompare(right.subscriptionId),
      )
      .map((subscription) => {
        if (subscription.activation === 'parent')
          throw new Error('Parent activation cannot own a domain subscription');

        return {
          id: subscription.subscriptionId,
          producerUnitId: subscription.producerUnitId,
          consumerUnitId: subscription.consumerUnitId,
          outputType: subscription.outputType,
          schemaVersion: subscription.schemaVersion,
          activation: subscription.activation,
          active: subscription.active,
        };
      }),
  };
}
