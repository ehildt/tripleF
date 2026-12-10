import type { CompiledDomainPlan } from '../../../../helpers/planning/compile-domain-plan.helper.types.js';

import { createDomainPlanHash } from './create-domain-plan-hash.helper.js';

function createPlan(task = 'Research the topic'): CompiledDomainPlan {
  return {
    units: [
      {
        id: 'research-1',
        domain: 'research',
        task,
        dependsOn: [],
        required: true,
        activation: 'classifier',
      },
    ],
    dependencies: [],
    subscriptions: [],
  };
}

describe('createDomainPlanHash', () => {
  it('is stable for an identical routed plan', () => {
    expect(createDomainPlanHash(createPlan())).toBe(
      createDomainPlanHash(createPlan()),
    );
  });

  it('canonicalizes nested keys and unordered topology collections', () => {
    const plan = createPlan();
    plan.units[0].dependsOn = ['vision-2', 'vision-1'];
    plan.units[0].input = {
      dataType: 'research.result',
      schemaVersion: 1,
      data: { z: 1, nested: { y: 2, b: 3 } },
    };
    plan.dependencies = [
      {
        producerUnitId: 'producer-2',
        consumerUnitId: 'consumer-2',
        required: false,
      },
      {
        producerUnitId: 'producer-1',
        consumerUnitId: 'consumer-1',
        required: true,
      },
    ];
    plan.subscriptions = [
      {
        id: 'subscription-2',
        producerUnitId: 'producer-2',
        consumerUnitId: 'consumer-2',
        outputType: 'research.result',
        schemaVersion: 1,
        activation: 'subscription',
        active: true,
      },
      {
        id: 'subscription-1',
        producerUnitId: 'producer-1',
        consumerUnitId: 'consumer-1',
        outputType: 'research.result',
        schemaVersion: 1,
        activation: 'classifier',
        active: true,
      },
    ];
    const reordered = structuredClone(plan);
    reordered.units[0].dependsOn.reverse();
    reordered.units[0].input = {
      dataType: 'research.result',
      schemaVersion: 1,
      data: { nested: { b: 3, y: 2 }, z: 1 },
    };
    reordered.dependencies.reverse();
    reordered.subscriptions.reverse();

    expect(createDomainPlanHash(plan)).toBe(createDomainPlanHash(reordered));
  });

  it('keeps unit order significant for parent composition', () => {
    const plan = createPlan();
    plan.units.push({
      ...plan.units[0],
      id: 'research-2',
      task: 'A second ordered unit',
    });
    const reversed = structuredClone(plan);
    reversed.units.reverse();

    expect(createDomainPlanHash(plan)).not.toBe(createDomainPlanHash(reversed));
  });

  it('changes when durable plan content changes', () => {
    expect(createDomainPlanHash(createPlan())).not.toBe(
      createDomainPlanHash(createPlan('Research a different topic')),
    );
  });
});
