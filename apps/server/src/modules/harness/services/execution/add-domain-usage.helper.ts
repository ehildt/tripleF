import type { DomainUsage } from '@triplef/agent/schemas';

/** Add optional provider-neutral token counts without losing an earlier phase. */
export function addDomainUsage(
  total: DomainUsage,
  additional: DomainUsage,
): DomainUsage {
  return {
    inputTokens: (total.inputTokens ?? 0) + (additional.inputTokens ?? 0),
    outputTokens: (total.outputTokens ?? 0) + (additional.outputTokens ?? 0),
  };
}
