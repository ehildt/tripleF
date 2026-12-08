import type { DomainDataDescriptor } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import type { CompiledDomainPlan } from './compile-domain-plan.helper.types.js';
import { deriveReactiveDomainConsumers } from './derive-reactive-domain-consumers.helper.js';
import type { DomainCapability } from './domain-capability.model.js';

const descriptor: DomainDataDescriptor = {
  dataType: 'research.result',
  schemaVersion: 1,
  schema: z.strictObject({ summary: z.string() }),
};

const explicitPlan: CompiledDomainPlan = {
  units: [
    {
      id: 'research',
      domain: 'research',
      task: 'Research the topic',
      dependsOn: [],
      required: true,
      activation: 'classifier',
    },
  ],
  dependencies: [],
  subscriptions: [],
};

const capabilities: DomainCapability[] = [
  {
    domain: 'research',
    description: 'Research',
    activation: 'classifier',
    consumes: [],
    produces: [descriptor],
    enablingTools: [],
  },
  {
    domain: 'obsidian',
    description: 'Curate',
    activation: 'both',
    consumes: [descriptor],
    produces: [],
    enablingTools: [],
    reactiveTask: 'Curate the result',
  },
];

describe('deriveReactiveDomainConsumers', () => {
  it('derives only optional consumers from explicit producers', () => {
    const result = deriveReactiveDomainConsumers({
      requestId: 'request-1',
      explicitPlan,
      capabilities,
    });

    expect(result.units).toHaveLength(1);
    expect(result.units[0]).toMatchObject({
      domain: 'obsidian',
      required: false,
      activation: 'subscription',
    });
    expect(result.dependencies[0].required).toBe(false);
    expect(result.subscriptions[0].outputType).toBe('research.result');
  });
});
