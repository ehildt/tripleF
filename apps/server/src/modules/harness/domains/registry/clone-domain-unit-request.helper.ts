import type { HarnessContext } from '../../services/context/harness-context.types.js';

import type { DomainUnitContext } from './domain-unit-context.model.js';

/** Clone a unit request and expose message images only to the Vision domain. */
export function cloneDomainUnitRequest(
  request: HarnessContext['request'],
  domain: DomainUnitContext['domain'],
): DomainUnitContext['request'] {
  const clone = structuredClone(request);
  if (domain !== 'vision') {
    clone.messages = clone.messages.map((message) =>
      message.images?.length ? { ...message, images: undefined } : message,
    );
  }
  return clone;
}
