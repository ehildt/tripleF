import type { DomainUnitContext } from './domain-unit-context.model.js';

/** Intent-derived settings exposed to one isolated domain unit. */
export type DomainUnitIntentSettings = Pick<
  DomainUnitContext,
  'language' | 'responseTemplate' | 'responsePrompt' | 'getDate'
>;
