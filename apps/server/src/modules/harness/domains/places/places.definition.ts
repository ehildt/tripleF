import { PlacesResultDataDescriptor } from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Places definition for local businesses and business reviews. */
export const PLACES_DOMAIN_DEFINITION = {
  domain: 'places',
  role: 'PlacesAssistant',
  description: 'Research places, businesses, and business reviews.',
  activation: 'classifier',
  produces: [PlacesResultDataDescriptor],
  enablingTools: [
    'brightDataPlacesSearch',
    'serperPlacesSearch',
    'serperBusinessReviewsSearch',
  ],
  tools: [
    'brightDataPlacesSearch',
    'serperPlacesSearch',
    'serperBusinessReviewsSearch',
  ],
  execution: { maxSteps: 1, parallelEligible: true },
  sideEffects: { mode: 'read-only', destructive: 'forbidden' },
} as const satisfies DomainDefinition;
