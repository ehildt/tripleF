import type { CompiledDomainPlan } from './compile-domain-plan.helper.types.js';
import type { CompileExplicitDomainPlanParams } from './compile-explicit-domain-plan.helper.types.js';
import { createDomainSubscription } from './create-domain-subscription.helper.js';
import { findCompatibleDomainDescriptors } from './find-compatible-domain-descriptors.helper.js';
import { orderDomainExecutionUnits } from './order-domain-execution-units.helper.js';

/** Compile required classifier-requested units, control dependencies, and typed routes. */
export function compileExplicitDomainPlan(
  params: CompileExplicitDomainPlanParams,
): CompiledDomainPlan {
  const orderedUnits = orderDomainExecutionUnits(params.plan);
  const unitsById = new Map(orderedUnits.map((unit) => [unit.id, unit]));
  const capabilities = new Map(
    params.capabilities.map((capability) => [capability.domain, capability]),
  );
  const result: CompiledDomainPlan = {
    units: orderedUnits.map((unit) => ({
      ...unit,
      required: true,
      activation: 'classifier',
    })),
    dependencies: [],
    subscriptions: [],
  };

  for (const consumer of orderedUnits) {
    for (const producerUnitId of consumer.dependsOn) {
      const producer = unitsById.get(producerUnitId)!;
      result.dependencies.push({
        producerUnitId,
        consumerUnitId: consumer.id,
        required: true,
      });
      const producerCapability = capabilities.get(producer.domain);
      const consumerCapability = capabilities.get(consumer.domain);
      if (!producerCapability || !consumerCapability) continue;
      for (const descriptor of findCompatibleDomainDescriptors(
        producerCapability,
        consumerCapability,
      )) {
        result.subscriptions.push(
          createDomainSubscription({
            requestId: params.requestId,
            producerUnitId,
            consumerUnitId: consumer.id,
            descriptor,
            activation: 'classifier',
          }),
        );
      }
    }
  }

  return result;
}
