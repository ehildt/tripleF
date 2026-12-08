import { DOMAIN_CAPABILITIES } from '../../../helpers/planning/domain-capability.constant.js';
import type { DomainCapability } from '../../../helpers/planning/domain-capability.model.js';

/** Resolve the request-local capability snapshot from the already-gated enabled tools. */
export function getEnabledDomainCapabilities(
  enabledToolNames: readonly string[],
): readonly DomainCapability[] {
  const enabledTools = new Set(enabledToolNames);
  return Object.freeze(
    DOMAIN_CAPABILITIES.filter(
      ({ enablingTools }) =>
        enablingTools.length === 0 ||
        enablingTools.some((toolName) => enabledTools.has(toolName)),
    ),
  );
}
