import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';

import type { CreateDomainSuccessResultParams } from './create-domain-success-result.helper.types.js';

/** Validate one produced descriptor and create a reference-only successful result. */
export function createDomainSuccessResult<TOutput>(
  params: CreateDomainSuccessResultParams<TOutput>,
): HarnessDomainResult<TOutput> {
  if (params.definition.produces.length !== 1)
    throw new Error(
      `Domain ${params.definition.domain} must declare exactly one produced result descriptor`,
    );

  const descriptor = params.definition.produces[0];

  if (!descriptor)
    throw new Error(
      `Missing output descriptor for ${params.definition.domain}`,
    );

  const output = descriptor.schema.parse(params.output) as TOutput;

  return {
    unitId: params.unit.id,
    domain: params.definition.domain,
    status: 'done',
    output,
    outputRef: `${params.ctx.requestId}/${params.unit.id}/${descriptor.dataType}`,
    usage: params.usage,
    toolResults: params.toolResults,
    ...(params.effects ? { effects: params.effects } : {}),
  };
}
