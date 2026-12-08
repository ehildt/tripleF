import { MediaResultDataDescriptor } from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Media discovery definition for image, video, and YouTube candidates. */
export const MEDIA_DOMAIN_DEFINITION = {
  domain: 'media',
  role: 'MediaAssistant',
  description: 'Discover requested images and videos.',
  activation: 'classifier',
  produces: [MediaResultDataDescriptor],
  enablingTools: [
    'brightDataImageSearch',
    'brightDataVideoSearch',
    'serperImageSearch',
    'serperVideoSearch',
    'youtubeVideoSearch',
  ],
  tools: [
    'brightDataImageSearch',
    'brightDataVideoSearch',
    'serperImageSearch',
    'serperVideoSearch',
    'youtubeVideoSearch',
  ],
  execution: { maxSteps: 1, parallelEligible: true },
  sideEffects: { mode: 'read-only', destructive: 'forbidden' },
} as const satisfies DomainDefinition;
