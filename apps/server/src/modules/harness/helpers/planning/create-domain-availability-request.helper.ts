import type { DomainAvailabilityRequest } from '../../domains/registry/domain-availability.model.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';

/** Build the shared attachment/capability view used by interpretation and execution. */
export function createDomainAvailabilityRequest(
  ctx: HarnessContext,
): DomainAvailabilityRequest {
  const hasAttachments = Boolean(
    ctx.buffers.length || ctx.processedMeta.length || ctx.visionTasks.length,
  );
  return {
    filters: ctx.filters,
    hasAttachments,
    visionAvailable: !ctx.visionExcluded && hasAttachments,
  };
}
