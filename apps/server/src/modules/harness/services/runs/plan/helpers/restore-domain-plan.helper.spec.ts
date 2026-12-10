import { describe, expect, it } from 'vitest';

import { restoreDomainPlan } from './restore-domain-plan.helper.js';
import type { RestoreDomainPlanParams } from './restore-domain-plan.helper.types.js';

function createRecords(): RestoreDomainPlanParams {
  return {
    units: [
      {
        unitId: 'obsidian-1',
        domain: 'obsidian',
        task: 'Curate the result',
        input: null,
        position: 1,
        required: false,
        activation: 'subscription',
      },
      {
        unitId: 'research-1',
        domain: 'research',
        task: 'Research the topic',
        input: {
          dataType: 'research.query',
          schemaVersion: 1,
          data: { query: 'topic' },
        },
        position: 0,
        required: true,
        activation: 'classifier',
      },
    ],
    dependencies: [
      {
        producerUnitId: 'research-1',
        consumerUnitId: 'obsidian-1',
        required: false,
      },
    ],
    subscriptions: [
      {
        subscriptionId: 'subscription-1',
        producerUnitId: 'research-1',
        consumerUnitId: 'obsidian-1',
        outputType: 'research.result',
        schemaVersion: 1,
        activation: 'subscription',
        active: true,
      },
    ],
  };
}

describe('restoreDomainPlan', () => {
  it('restores position order, dependency inputs, policy, and subscriptions', () => {
    const records = createRecords();

    const plan = restoreDomainPlan(records);

    expect(plan.units.map((unit) => unit.id)).toEqual([
      'research-1',
      'obsidian-1',
    ]);
    expect(plan.units[1].dependsOn).toEqual(['research-1']);
    expect(plan.units[1]).toMatchObject({
      required: false,
      activation: 'subscription',
    });
    expect(plan.dependencies).toEqual(records.dependencies);
    expect(plan.subscriptions).toEqual([
      {
        id: 'subscription-1',
        producerUnitId: 'research-1',
        consumerUnitId: 'obsidian-1',
        outputType: 'research.result',
        schemaVersion: 1,
        activation: 'subscription',
        active: true,
      },
    ]);
    expect(records.units[0].unitId).toBe('obsidian-1');
  });

  it('rejects ambiguous duplicate positions', () => {
    const records = createRecords();
    records.units[1].position = 1;

    expect(() => restoreDomainPlan(records)).toThrow(
      'Duplicate persisted domain plan position 1',
    );
  });

  it('validates persisted task input through the public unit contract', () => {
    const records = createRecords();
    records.units[0].input = { invalid: true };

    expect(() => restoreDomainPlan(records)).toThrow();
  });
});
