import type { HarnessContext } from '../../services/context/harness-context.types.js';

import type { DomainUnitMediaState } from './create-domain-unit-media-state.helper.types.js';
import type { DomainUnitContext } from './domain-unit-context.model.js';

/** Clone attachment references and expose mutable media only to Vision. */
export function createDomainUnitMediaState(
  parent: Pick<
    HarnessContext,
    'processedMeta' | 'documentOriginals' | 'buffers'
  >,
  domain: DomainUnitContext['domain'],
): DomainUnitMediaState {
  const isVision = domain === 'vision';
  return {
    attachments: parent.processedMeta.map((entry) => ({ ...entry })),
    documents: isVision
      ? parent.documentOriginals.map((entry) => ({ ...entry }))
      : [],
    buffers: isVision
      ? parent.buffers.map((buffer) => Buffer.from(buffer))
      : [],
    processedMeta: isVision
      ? parent.processedMeta.map((entry) => ({ ...entry }))
      : [],
  };
}
