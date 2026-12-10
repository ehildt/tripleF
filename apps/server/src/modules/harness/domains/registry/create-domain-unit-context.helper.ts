import { cloneDomainUnitRequest } from './clone-domain-unit-request.helper.js';
import type { CreateDomainUnitContextParams } from './create-domain-unit-context.helper.types.js';
import { createDomainUnitIntentSettings } from './create-domain-unit-intent-settings.helper.js';
import { createDomainUnitMediaState } from './create-domain-unit-media-state.helper.js';
import type { DomainUnitContext } from './domain-unit-context.model.js';
import { resolveDomainUnitInputs } from './resolve-domain-unit-inputs.helper.js';

/** Create fresh unit-local state without exposing the mutable parent context. */
export function createDomainUnitContext(
  params: CreateDomainUnitContextParams,
): DomainUnitContext {
  const { parent, unit } = params;
  const { input, inputs } = resolveDomainUnitInputs({
    unit,
    definition: params.definition,
    records: params.records,
    subscriptions: parent.outputs.domainSubscriptions,
  });

  return {
    requestId: parent.requestId,
    unitId: unit.id,
    domain: unit.domain,
    ...(parent.sessionId ? { sessionId: parent.sessionId } : {}),
    ...(parent.memoryPartition
      ? { memoryPartition: parent.memoryPartition }
      : {}),
    ...(parent.memoryCognition
      ? { memoryCognition: parent.memoryCognition }
      : {}),
    filters: structuredClone(parent.filters),
    model: parent.model,
    request: cloneDomainUnitRequest(parent.request, unit.domain),
    abortSignal: parent.abortSignal,
    ...createDomainUnitIntentSettings(parent.outputs.intent, unit.domain),
    ...(input ? { input } : {}),
    inputs,
    ...createDomainUnitMediaState(parent, unit.domain),
    toolResults: [],
  };
}
