import { KnowledgeResultDataDescriptor } from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Knowledge definition for encyclopedia search and sequential document continuation. */
export const KNOWLEDGE_DOMAIN_DEFINITION = {
  domain: 'knowledge',
  role: 'KnowledgeAssistant',
  description: 'Search and read the enabled encyclopedia knowledge base.',
  activation: 'classifier',
  produces: [KnowledgeResultDataDescriptor],
  enablingTools: ['encyclopedia-search'],
  tools: ['encyclopedia-search', 'encyclopedia-read'],
  execution: { maxSteps: 3, parallelEligible: true },
  sideEffects: { mode: 'read-only', destructive: 'forbidden' },
} as const satisfies DomainDefinition;
