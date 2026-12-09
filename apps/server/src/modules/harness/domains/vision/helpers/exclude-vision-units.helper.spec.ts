import type { CompiledDomainPlan } from '../../../helpers/planning/compile-domain-plan.helper.types.js';

import { excludeVisionUnits } from './exclude-vision-units.helper.js';

describe('excludeVisionUnits', () => {
  it('removes Vision units and all of their dependency and subscription edges', () => {
    const plan: CompiledDomainPlan = {
      units: [
        {
          id: 'vision',
          domain: 'vision',
          task: 'Analyze',
          dependsOn: [],
          required: true,
          activation: 'classifier',
        },
        {
          id: 'research',
          domain: 'research',
          task: 'Research',
          dependsOn: ['vision'],
          required: true,
          activation: 'classifier',
        },
        {
          id: 'assistant',
          domain: 'assistant',
          task: 'Respond',
          dependsOn: ['research'],
          required: true,
          activation: 'classifier',
        },
      ],
      dependencies: [
        {
          producerUnitId: 'vision',
          consumerUnitId: 'research',
          required: true,
        },
        {
          producerUnitId: 'research',
          consumerUnitId: 'assistant',
          required: true,
        },
      ],
      subscriptions: [
        {
          id: 'vision-subscription',
          producerUnitId: 'vision',
          consumerUnitId: 'research',
          outputType: 'vision.result',
          schemaVersion: 1,
          activation: 'classifier',
          active: true,
        },
        {
          id: 'research-subscription',
          producerUnitId: 'research',
          consumerUnitId: 'assistant',
          outputType: 'research.result',
          schemaVersion: 1,
          activation: 'classifier',
          active: true,
        },
      ],
    };

    expect(excludeVisionUnits(plan)).toEqual({
      units: [{ ...plan.units[1], dependsOn: [] }, plan.units[2]],
      dependencies: [plan.dependencies[1]],
      subscriptions: [plan.subscriptions[1]],
    });
  });
});
