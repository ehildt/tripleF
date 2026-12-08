import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { createReactiveDomainConsumer } from './create-reactive-domain-consumer.helper.js';
import type { CreateReactiveDomainConsumerParams } from './create-reactive-domain-consumer.helper.types.js';

const params: CreateReactiveDomainConsumerParams = {
  requestId: 'request-1',
  producer: {
    id: 'research',
    domain: 'research',
    task: 'Research the topic',
    dependsOn: [],
  },
  consumer: {
    domain: 'obsidian',
    description: 'Curate',
    activation: 'both',
    consumes: [
      {
        dataType: 'research.result',
        schemaVersion: 1,
        schema: z.strictObject({ summary: z.string() }),
      },
    ],
    produces: [],
    reactiveTask: 'Curate the result',
  },
  descriptor: {
    dataType: 'research.result',
    schemaVersion: 1,
    schema: z.strictObject({ summary: z.string() }),
  },
  explicitUnits: [],
  existingUnitIds: ['research'],
};

describe('createReactiveDomainConsumer', () => {
  it('creates one deterministic non-blocking consumer', () => {
    const first = createReactiveDomainConsumer(params);
    const second = createReactiveDomainConsumer(params);

    expect(first).toEqual(second);
    expect(first?.unit).toMatchObject({
      domain: 'obsidian',
      required: false,
      activation: 'subscription',
      dependsOn: ['research'],
    });
    expect(first?.dependency.required).toBe(false);
    expect(first?.subscription.activation).toBe('subscription');
  });

  it('rejects self-activation, existing explicit activation, and excess fan-out', () => {
    expect(
      createReactiveDomainConsumer({
        ...params,
        consumer: { ...params.consumer, domain: 'research' },
      }),
    ).toBeUndefined();
    expect(
      createReactiveDomainConsumer({
        ...params,
        explicitUnits: [
          {
            id: 'curate',
            domain: 'obsidian',
            task: 'Curate the research result',
            dependsOn: ['research'],
          },
        ],
      }),
    ).toBeUndefined();
    expect(
      createReactiveDomainConsumer({
        ...params,
        existingUnitIds: Array.from(
          { length: 8 },
          (_, index) => `unit-${index}`,
        ),
      }),
    ).toBeUndefined();
  });

  it('rejects a consumer with omitted input descriptors', () => {
    expect(
      createReactiveDomainConsumer({
        ...params,
        consumer: {
          domain: 'obsidian',
          description: 'Curate',
          activation: 'both',
          produces: [],
          reactiveTask: 'Curate the result',
        },
      }),
    ).toBeUndefined();
  });

  it('rejects incompatible versions and missing reactive policy', () => {
    expect(
      createReactiveDomainConsumer({
        ...params,
        descriptor: { ...params.descriptor, schemaVersion: 2 },
      }),
    ).toBeUndefined();
    expect(() =>
      createReactiveDomainConsumer({
        ...params,
        consumer: { ...params.consumer, reactiveTask: undefined },
      }),
    ).toThrow('no reactive task');
  });

  it('rejects a deterministic unit ID collision', () => {
    const created = createReactiveDomainConsumer(params);
    expect(() =>
      createReactiveDomainConsumer({
        ...params,
        existingUnitIds: ['research', created!.unit.id],
      }),
    ).toThrow('Domain execution unit ID collision');
  });
});
