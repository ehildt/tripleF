import { CommerceResultDataDescriptor } from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Commerce definition for product and shopping-offer discovery. */
export const COMMERCE_DOMAIN_DEFINITION = {
  domain: 'commerce',
  role: 'CommerceAssistant',
  description: 'Research products, prices, and shopping offers.',
  activation: 'classifier',
  produces: [CommerceResultDataDescriptor],
  enablingTools: ['brightDataShoppingSearch', 'serperShoppingSearch'],
  tools: ['brightDataShoppingSearch', 'serperShoppingSearch'],
  execution: { maxSteps: 1, parallelEligible: true },
  sideEffects: { mode: 'read-only', destructive: 'forbidden' },
} as const satisfies DomainDefinition;
