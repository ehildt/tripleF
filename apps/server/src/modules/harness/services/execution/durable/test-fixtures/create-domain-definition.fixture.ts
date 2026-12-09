import { z } from 'zod';

import type { DomainDefinition } from '../../../../domains/registry/domain-definition.model.js';

/** Exact vision.result v1 descriptor used by durable restoration specs. */
export function createDomainDefinitionFixture(): DomainDefinition {
  return {
    domain: 'vision',
    role: 'VisionAssistant',
    description: 'Validate durable vision results',
    activation: 'both',
    produces: [
      {
        dataType: 'vision.result',
        schemaVersion: 1,
        schema: z.strictObject({
          operation: z.literal('describe'),
          description: z.string(),
        }),
      },
    ],
    execution: { maxSteps: 4, parallelEligible: false },
    sideEffects: { mode: 'read-only', destructive: 'forbidden' },
  };
}
