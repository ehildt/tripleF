import type { DomainExecutionPlan } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';

import { assertDomainPlanAcyclic } from './assert-domain-plan-acyclic.helper.js';

function createPlan(): DomainExecutionPlan {
  return [
    {
      id: 'research',
      domain: 'research',
      task: 'Research',
      dependsOn: [],
    },
    {
      id: 'media',
      domain: 'media',
      task: 'Discover media',
      dependsOn: ['research'],
    },
  ];
}

describe('assertDomainPlanAcyclic', () => {
  it('accepts empty, independent, and dependency-ordered plans', () => {
    expect(() => assertDomainPlanAcyclic([])).not.toThrow();
    expect(() => assertDomainPlanAcyclic(createPlan())).not.toThrow();
  });

  it('rejects direct and indirect cycles', () => {
    const plan = createPlan();
    plan[0].dependsOn = ['media'];
    expect(() => assertDomainPlanAcyclic(plan)).toThrow('dependency cycle');

    expect(() =>
      assertDomainPlanAcyclic([
        {
          id: 'self',
          domain: 'research',
          task: 'Invalid self dependency',
          dependsOn: ['self'],
        },
      ]),
    ).toThrow('dependency cycle');
  });
});
