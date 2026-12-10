import type {
  DomainResolvedInput,
  DomainUnitTaskInput,
} from './domain-unit-context.model.js';
import type {
  ResolvedDomainUnitInputs,
  ResolveDomainUnitInputsParams,
} from './resolve-domain-unit-inputs.helper.types.js';

/** Resolve and schema-validate only task data and subscribed producer outputs. */
export function resolveDomainUnitInputs(
  params: ResolveDomainUnitInputsParams,
): ResolvedDomainUnitInputs {
  const descriptors = params.definition.consumes ?? [];
  const routedProducerIds = new Set(
    params.subscriptions
      .filter((subscription) => subscription.consumerUnitId === params.unit.id)
      .map((subscription) => subscription.producerUnitId),
  );
  let input: DomainUnitTaskInput | undefined;

  if (params.unit.input) {
    const proposed = params.unit.input;
    const descriptor = descriptors.find(
      (candidate) =>
        candidate.dataType === proposed.dataType &&
        candidate.schemaVersion === proposed.schemaVersion,
    );

    if (!descriptor)
      throw new Error(
        `Unit ${params.unit.id} supplies unsupported input ${proposed.dataType} v${proposed.schemaVersion}`,
      );

    input = {
      dataType: descriptor.dataType,
      schemaVersion: descriptor.schemaVersion,
      data: descriptor.schema.parse(proposed.data),
    };
  }

  const inputs: DomainResolvedInput[] = [];
  for (const producerUnitId of params.unit.dependsOn) {
    if (!routedProducerIds.has(producerUnitId)) continue;

    const record = params.records.get(producerUnitId);

    if (!record)
      throw new Error(
        `Unit ${params.unit.id} requires unavailable producer ${producerUnitId}`,
      );

    const { event, result } = record;
    const descriptor = descriptors.find(
      (candidate) =>
        candidate.dataType === event.outputType &&
        candidate.schemaVersion === event.schemaVersion,
    );

    if (!descriptor)
      throw new Error(
        `Unit ${params.unit.id} cannot consume ${event.outputType} v${event.schemaVersion} from ${producerUnitId}`,
      );

    inputs.push({
      producerUnitId,
      producerDomain: event.domain,
      dataType: descriptor.dataType,
      schemaVersion: descriptor.schemaVersion,
      data: descriptor.schema.parse(result.output),
      outputRef: event.outputRef,
      eventId: event.eventId,
    });
  }

  return { ...(input ? { input } : {}), inputs };
}
