import { AssistantResponseDataDescriptor } from '@triplef/agent/schemas';

import type {
  CompiledDomainPlan,
  CompiledDomainUnit,
} from '../../../helpers/planning/compile-domain-plan.helper.types.js';
import { createReactiveDomainConsumer } from '../../../helpers/planning/create-reactive-domain-consumer.helper.js';
import { ASSISTANT_DOMAIN_DEFINITION } from '../../assistant/assistant.definition.js';
import { OBSIDIAN_DOMAIN_DEFINITION } from '../obsidian.definition.js';

import type { RouteObsidianAssistantResponseParams } from './route-obsidian-assistant-response.helper.types.js';

/** Add one parent-owned final-response producer when no Obsidian unit already handles the request. */
export function routeObsidianAssistantResponse(
  params: RouteObsidianAssistantResponseParams,
): CompiledDomainPlan {
  const { plan, registry } = params;
  if (
    !params.autoSave ||
    params.clarification ||
    plan.units.some((unit) => unit.domain === OBSIDIAN_DOMAIN_DEFINITION.domain)
  )
    return plan;

  if (
    plan.units.some(
      (unit) =>
        unit.domain === ASSISTANT_DOMAIN_DEFINITION.domain &&
        unit.activation === 'parent',
    )
  )
    return plan;

  const obsidian = registry.registrations.find(
    ({ registration }) =>
      registration.definition.domain === OBSIDIAN_DOMAIN_DEFINITION.domain,
  );
  if (
    obsidian?.availability.enabled !== true ||
    obsidian.availability.subscriptionEnabled !== true
  )
    return plan;

  const assistant = registry.registrations.find(
    ({ registration }) =>
      registration.definition.domain === ASSISTANT_DOMAIN_DEFINITION.domain,
  );
  if (!assistant)
    throw new Error('Assistant response routing requires the Assistant domain');
  if (!assistant.availability.enabled) return plan;

  const producer: CompiledDomainUnit = {
    id: 'assistant-response',
    domain: ASSISTANT_DOMAIN_DEFINITION.domain,
    task: 'Publish the successful parent-owned final Assistant response.',
    dependsOn: [],
    required: false,
    activation: 'parent',
  };
  if (plan.units.some((unit) => unit.id === producer.id))
    throw new Error(`Domain execution unit ID collision: ${producer.id}`);

  const created = createReactiveDomainConsumer({
    requestId: params.requestId,
    producer,
    consumer: obsidian.registration.definition,
    descriptor: AssistantResponseDataDescriptor,
    explicitUnits: plan.units,
    existingUnitIds: [...plan.units.map((unit) => unit.id), producer.id],
  });
  if (!created) return plan;

  return {
    units: [...plan.units, producer, created.unit],
    dependencies: [...plan.dependencies, created.dependency],
    subscriptions: [...plan.subscriptions, created.subscription],
  };
}
