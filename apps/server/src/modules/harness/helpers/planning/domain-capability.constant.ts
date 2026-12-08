import {
  AssistantMessageDataDescriptor,
  AssistantResponseDataDescriptor,
  VisionResultDataDescriptor,
} from '@triplef/agent/schemas';

import type { DomainCapability } from './domain-capability.model.js';

/** Maximum explicit plus derived units in one inert compiled request plan. */
export const MAX_COMPILED_UNITS = 8;

/**
 * Minimal built-in capabilities available to Phase 1B planning. Vision remains
 * excluded until its isolated worker migration; empty production descriptor
 * lists mean that no typed handoff exists yet, not that an arbitrary JSON one is allowed.
 */
export const DOMAIN_CAPABILITIES: readonly DomainCapability[] = [
  {
    domain: 'research',
    description: 'Investigate external facts, current events, and sources.',
    activation: 'classifier',
    consumes: [VisionResultDataDescriptor],
    produces: [],
    enablingTools: [
      'brightDataWebSearch',
      'brightDataNewsSearch',
      'serperWebSearch',
      'serperNewsSearch',
    ],
  },
  {
    domain: 'media',
    description: 'Discover requested images and videos.',
    activation: 'classifier',
    consumes: [],
    produces: [],
    enablingTools: [
      'brightDataImageSearch',
      'brightDataVideoSearch',
      'serperImageSearch',
      'serperVideoSearch',
      'youtubeVideoSearch',
    ],
  },
  {
    domain: 'commerce',
    description: 'Research products, prices, and shopping offers.',
    activation: 'classifier',
    consumes: [],
    produces: [],
    enablingTools: ['brightDataShoppingSearch', 'serperShoppingSearch'],
  },
  {
    domain: 'places',
    description: 'Research places, businesses, and business reviews.',
    activation: 'classifier',
    consumes: [],
    produces: [],
    enablingTools: [
      'brightDataPlacesSearch',
      'serperPlacesSearch',
      'serperBusinessReviewsSearch',
    ],
  },
  {
    domain: 'finance',
    description:
      'Research market instruments, quotes, history, and financial news.',
    activation: 'classifier',
    consumes: [],
    produces: [],
    enablingTools: [
      'eodhdSearch',
      'eodhdQuote',
      'eodhdHistory',
      'eodhdTechnical',
      'eodhdIntraday',
      'eodhdNews',
      'eodhdFundamentals',
    ],
  },
  {
    domain: 'obsidian',
    description: 'Read or curate the explicitly enabled Obsidian vault.',
    activation: 'both',
    consumes: [AssistantMessageDataDescriptor, AssistantResponseDataDescriptor],
    produces: [],
    enablingTools: ['obsidianSearchNotes'],
    reactiveTask:
      'Curate the received compatible output under the configured vault and side-effect policy.',
  },
  {
    domain: 'memory',
    description: 'Recall or mutate explicitly enabled user memory.',
    activation: 'classifier',
    consumes: [],
    produces: [],
    enablingTools: ['memory-partition-recall'],
  },
  {
    domain: 'knowledge',
    description: 'Search and read the enabled encyclopedia knowledge base.',
    activation: 'classifier',
    consumes: [],
    produces: [],
    enablingTools: ['memory-partition-recall'],
  },
] as const;
