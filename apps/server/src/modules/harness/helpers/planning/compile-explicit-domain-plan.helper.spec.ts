import type { DomainDataDescriptor } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { compileExplicitDomainPlan } from './compile-explicit-domain-plan.helper.js';
import type { DomainCapability } from './domain-capability.model.js';

const descriptor: DomainDataDescriptor = {
  dataType: 'research.result',
  schemaVersion: 1,
  schema: z.strictObject({ summary: z.string() }),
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

describe('compileExplicitDomainPlan', () => {
  it('creates required ordered units, dependencies, and exact-version subscriptions', () => {
    const result = compileExplicitDomainPlan({
      requestId: 'request-1',
      plan: [
        {
          id: 'curate',
          domain: 'obsidian',
          task: 'Curate research',
          dependsOn: ['research'],
        },
        {
          id: 'research',
          domain: 'research',
          task: 'Research the topic',
          dependsOn: [],
        },
      ],
      capabilities,
    });

    expect(result.units.map(({ id }) => id)).toEqual(['research', 'curate']);
    expect(result.units.every(({ required }) => required)).toBe(true);
    expect(result.dependencies).toEqual([
      {
        producerUnitId: 'research',
        consumerUnitId: 'curate',
        required: true,
      },
    ]);
    expect(result.subscriptions).toHaveLength(1);
    expect(result.subscriptions[0].activation).toBe('classifier');
  });
});
