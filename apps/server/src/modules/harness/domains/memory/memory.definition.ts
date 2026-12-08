import { MemoryResultDataDescriptor } from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Memory definition with scoped recall and explicit-only destructive mutations. */
export const MEMORY_DOMAIN_DEFINITION = {
  domain: 'memory',
  role: 'MemoryAssistant',
  description: 'Recall or mutate explicitly enabled user memory.',
  activation: 'classifier',
  produces: [MemoryResultDataDescriptor],
  enablingTools: ['memory-partition-recall'],
  tools: [
    'memory-partition-recall',
    'memory-partition-delete',
    'memory-cognition-delete',
    'memory-cognition-forget',
  ],
  execution: {
    maxSteps: 3,
    parallelEligible: false,
    toolCallConcurrency: 1,
  },
  sideEffects: { mode: 'mixed', destructive: 'explicit-only' },
} as const satisfies DomainDefinition;
