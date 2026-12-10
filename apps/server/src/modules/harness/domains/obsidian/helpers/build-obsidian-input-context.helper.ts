import type { DomainResolvedInput } from '../../registry/domain-unit-context.model.js';

/** Serialize every validated dependency without discarding individual results. */
export function buildObsidianInputContext(
  inputs: readonly DomainResolvedInput[],
): string {
  return inputs.map((input) => JSON.stringify(input) ?? 'null').join('\n');
}
