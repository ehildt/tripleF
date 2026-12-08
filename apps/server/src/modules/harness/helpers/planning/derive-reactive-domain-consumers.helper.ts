import type { CompiledDomainPlan } from './compile-domain-plan.helper.types.js';
import { createReactiveDomainConsumer } from './create-reactive-domain-consumer.helper.js';
import type { DeriveReactiveDomainConsumersParams } from './derive-reactive-domain-consumers.helper.types.js';

/** Derive bounded optional consumers only from explicit producers, never reactive chains. */
export function deriveReactiveDomainConsumers(
  params: DeriveReactiveDomainConsumersParams,
): CompiledDomainPlan {
  const capabilities = new Map(
    params.capabilities.map((capability) => [capability.domain, capability]),
  );
  const result: CompiledDomainPlan = {
    units: [],
    dependencies: [],
    subscriptions: [],
  };

  for (const producer of params.explicitPlan.units) {
    const producerCapability = capabilities.get(producer.domain);
    if (!producerCapability) continue;
    for (const descriptor of producerCapability.produces) {
      for (const consumer of params.capabilities) {
        const created = createReactiveDomainConsumer({
          requestId: params.requestId,
          producer,
          consumer,
          descriptor,
          explicitUnits: params.explicitPlan.units,
          existingUnitIds: [
            ...params.explicitPlan.units.map((unit) => unit.id),
            ...result.units.map((unit) => unit.id),
          ],
        });
        if (!created) continue;
        result.units.push(created.unit);
        result.dependencies.push(created.dependency);
        result.subscriptions.push(created.subscription);
      }
    }
  }

  return result;
}
