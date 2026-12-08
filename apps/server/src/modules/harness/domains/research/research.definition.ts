import {
  ResearchResultDataDescriptor,
  VisionResultDataDescriptor,
} from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Research web/news/fetch/scrape definition with explicitly inherited memory/knowledge tools. */
export const RESEARCH_DOMAIN_DEFINITION = {
  domain: 'research',
  role: 'ResearchAssistant',
  description: 'Investigate external facts, current events, and sources.',
  activation: 'classifier',
  consumes: [VisionResultDataDescriptor],
  produces: [ResearchResultDataDescriptor],
  enablingTools: [
    'brightDataWebSearch',
    'brightDataNewsSearch',
    'brightDataWebpageScrape',
    'serperWebSearch',
    'serperNewsSearch',
    'serperWebpageScrape',
  ],
  tools: [
    'brightDataWebSearch',
    'brightDataNewsSearch',
    'brightDataWebpageScrape',
    'serperWebSearch',
    'serperNewsSearch',
    'serperWebpageScrape',
  ],
  inheritedTools: [
    'webFetch',
    'memory-partition-recall',
    'encyclopedia-search',
    'encyclopedia-read',
  ],
  execution: { maxSteps: 3, parallelEligible: true },
  sideEffects: { mode: 'read-only', destructive: 'forbidden' },
} as const satisfies DomainDefinition;
