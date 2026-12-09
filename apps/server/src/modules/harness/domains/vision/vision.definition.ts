import {
  VisionResultDataDescriptor,
  VisionTaskDataDescriptor,
} from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Typed Vision definition for attached image and deferred PDF-page execution. */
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
