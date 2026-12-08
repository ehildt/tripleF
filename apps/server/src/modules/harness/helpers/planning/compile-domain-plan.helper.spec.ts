import type {
  DomainDataDescriptor,
  DomainExecutionUnit,
} from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { compileDomainPlan } from './compile-domain-plan.helper.js';
import type { DomainCapability } from './domain-capability.model.js';

const researchResult: DomainDataDescriptor = {
  dataType: 'research.result',
  schemaVersion: 1,
  schema: z.strictObject({ summary: z.string() }),
};

function createCapability(
  domain: string,
  overrides: Partial<DomainCapability> = {},
): DomainCapability {
  return {
    domain,
    description: `Description for ${domain}`,
    activation: 'classifier',
    consumes: [],
    produces: [],
    enablingTools: [],
    ...overrides,
  };
}

function createExecutionUnit(
  id: string,
  domain = 'research',
  dependsOn: string[] = [],
): DomainExecutionUnit {
  return { id, domain, task: `Task for ${id}`, dependsOn };
}

function createResearchProducer(): DomainCapability {
  return createCapability('research', { produces: [researchResult] });
}

function createReactiveConsumer(
  domain = 'obsidian',
  descriptor: DomainDataDescriptor = researchResult,
): DomainCapability {
  return createCapability(domain, {
    activation: 'both',
    consumes: [descriptor],
    reactiveTask: `Process compatible output for ${domain}`,
  });
}

describe('compileDomainPlan', () => {
  it('preserves legacy empty plans and suppresses plans needing clarification', () => {
    const params = {
      requestId: 'request-1',
      capabilities: [createResearchProducer()],
    };

    expect(
      compileDomainPlan({ ...params, plan: [], clarification: false }),
    ).toEqual({ units: [], dependencies: [], subscriptions: [] });
    expect(
      compileDomainPlan({
        ...params,
        plan: [createExecutionUnit('research')],
        clarification: true,
      }),
    ).toEqual({ units: [], dependencies: [], subscriptions: [] });
  });

  it('orders explicit units and creates required typed dependencies', () => {
    const result = compileDomainPlan({
      requestId: 'request-1',
      plan: [
        createExecutionUnit('curate', 'obsidian', ['research']),
        createExecutionUnit('research'),
      ],
      capabilities: [createResearchProducer(), createReactiveConsumer()],
      clarification: false,
    });

    expect(result.units.map(({ id }) => id)).toEqual(['research', 'curate']);
    expect(result.units.every(({ required }) => required)).toBe(true);
    expect(
      result.units.every(({ activation }) => activation === 'classifier'),
    ).toBe(true);
    expect(result.dependencies).toEqual([
      {
        producerUnitId: 'research',
        consumerUnitId: 'curate',
        required: true,
      },
    ]);
    expect(result.subscriptions).toHaveLength(1);
    expect(result.subscriptions[0]).toMatchObject({
      producerUnitId: 'research',
      consumerUnitId: 'curate',
      outputType: 'research.result',
      schemaVersion: 1,
      activation: 'classifier',
      active: true,
    });
  });

  it('derives a deterministic optional reactive consumer from exact descriptors', () => {
    const params = {
      requestId: 'request-1',
      plan: [createExecutionUnit('research')],
      capabilities: [createResearchProducer(), createReactiveConsumer()],
      clarification: false,
    };

    const first = compileDomainPlan(params);
    const second = compileDomainPlan(params);

    expect(first).toEqual(second);
    expect(first.units).toHaveLength(2);
    expect(first.units[1]).toMatchObject({
      domain: 'obsidian',
      required: false,
      activation: 'subscription',
      dependsOn: ['research'],
      task: 'Process compatible output for obsidian',
    });
    expect(first.dependencies[0]).toMatchObject({
      producerUnitId: 'research',
      consumerUnitId: first.units[1].id,
      required: false,
    });
    expect(first.subscriptions[0]).toMatchObject({
      consumerUnitId: first.units[1].id,
      activation: 'subscription',
      outputType: 'research.result',
      schemaVersion: 1,
    });
  });

  it('does not derive consumers for an exact type with the wrong version', () => {
    const result = compileDomainPlan({
      requestId: 'request-1',
      plan: [createExecutionUnit('research')],
      capabilities: [
        createResearchProducer(),
        createReactiveConsumer('obsidian', {
          ...researchResult,
          schemaVersion: 2,
        }),
      ],
      clarification: false,
    });

    expect(result.units).toHaveLength(1);
    expect(result.subscriptions).toEqual([]);
  });

  it('prevents reactive self-activation', () => {
    const result = compileDomainPlan({
      requestId: 'request-1',
      plan: [createExecutionUnit('research')],
      capabilities: [
        createCapability('research', {
          activation: 'both',
          consumes: [researchResult],
          produces: [researchResult],
          reactiveTask: 'Consume my own output',
        }),
      ],
      clarification: false,
    });

    expect(result.units).toHaveLength(1);
    expect(result.subscriptions).toEqual([]);
  });

  it('does not duplicate a consumer already activated by an explicit dependency', () => {
    const result = compileDomainPlan({
      requestId: 'request-1',
      plan: [
        createExecutionUnit('research'),
        createExecutionUnit('curate', 'obsidian', ['research']),
      ],
      capabilities: [createResearchProducer(), createReactiveConsumer()],
      clarification: false,
    });

    expect(result.units.map(({ id }) => id)).toEqual(['research', 'curate']);
    expect(result.subscriptions).toHaveLength(1);
    expect(result.subscriptions[0].activation).toBe('classifier');
  });

  it('bounds derived fan-out and never recursively expands reactive units', () => {
    const chainedResult: DomainDataDescriptor = {
      dataType: 'curation.result',
      schemaVersion: 1,
      schema: z.strictObject({ path: z.string() }),
    };
    const consumers = Array.from({ length: 10 }, (_, index) =>
      createReactiveConsumer(`consumer-${index}`),
    );
    consumers[0] = createCapability('consumer-0', {
      activation: 'both',
      consumes: [researchResult],
      produces: [chainedResult],
      reactiveTask: 'Consume research and produce curation',
    });
    const result = compileDomainPlan({
      requestId: 'request-1',
      plan: [createExecutionUnit('research')],
      capabilities: [
        createResearchProducer(),
        ...consumers,
        createReactiveConsumer('final-consumer', chainedResult),
      ],
      clarification: false,
    });

    expect(result.units).toHaveLength(8);
    expect(result.subscriptions).toHaveLength(7);
    expect(result.units.some(({ domain }) => domain === 'final-consumer')).toBe(
      false,
    );
  });

  it('fails catalog definitions that lack a server-owned reactive task', () => {
    expect(() =>
      compileDomainPlan({
        requestId: 'request-1',
        plan: [createExecutionUnit('research')],
        capabilities: [
          createResearchProducer(),
          createCapability('obsidian', {
            activation: 'both',
            consumes: [researchResult],
          }),
        ],
        clarification: false,
      }),
    ).toThrow('Subscription-capable domain has no reactive task: obsidian');
  });
});
