import {
  VisionResultDataDescriptor,
  VisionTaskDataDescriptor,
} from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Vision definition registered but deliberately unavailable until its 1D worker migration. */
export const VISION_DOMAIN_DEFINITION = {
  domain: 'vision',
  role: 'VisionAssistant',
  description:
    'Analyze, compare, transcribe, and preprocess attached visual media.',
  activation: 'both',
  consumes: [VisionTaskDataDescriptor],
  produces: [VisionResultDataDescriptor],
  tools: [
    'requestGrayscale',
    'requestDenoised',
    'requestSharpened',
    'requestClahe',
  ],
  execution: {
    maxSteps: 1,
    parallelEligible: false,
    toolCallConcurrency: 1,
  },
  sideEffects: { mode: 'write', destructive: 'forbidden' },
} as const satisfies DomainDefinition;
