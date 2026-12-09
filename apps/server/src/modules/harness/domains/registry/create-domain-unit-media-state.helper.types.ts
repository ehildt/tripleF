import type { DomainUnitContext } from './domain-unit-context.model.js';

/** Fresh attachment and domain-visible media state for one execution unit. */
export type DomainUnitMediaState = Pick<
  DomainUnitContext,
  'attachments' | 'documents' | 'buffers' | 'processedMeta'
>;
