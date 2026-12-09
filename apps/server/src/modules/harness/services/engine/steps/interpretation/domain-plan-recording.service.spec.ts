import { describe, expect, it, vi } from 'vitest';

import type { DomainRegistryService } from '../../../../domains/registry/domain-registry.service.js';
import type { VisionRoutingService } from '../../../../domains/vision/vision-routing.service.js';
import type { CompiledDomainPlan } from '../../../../helpers/planning/compile-domain-plan.helper.types.js';
import { createHarnessContext } from '../test-fixtures/create-harness-context.fixture.js';
import { createIntentResult } from '../test-fixtures/create-intent-result.fixture.js';

import { DomainPlanRecordingService } from './domain-plan-recording.service.js';

function createServices() {
  const visionRouting = { route: vi.fn() } as unknown as VisionRoutingService;
  const domainRegistry = {
    resolveWorker: vi.fn(),
  } as unknown as DomainRegistryService;
  vi.mocked(visionRouting.route).mockImplementation(({ plan }) => plan);
  vi.mocked(domainRegistry.resolveWorker).mockImplementation(
    ({ domain }) =>
      ({
        definition: { domain },
      }) as ReturnType<DomainRegistryService['resolveWorker']>,
  );
  return {
    service: new DomainPlanRecordingService(visionRouting, domainRegistry),
    visionRouting,
    domainRegistry,
  };
}

function researchPlan(): CompiledDomainPlan {
  return {
    units: [
      {
        id: 'research',
        domain: 'research',
        task: 'Investigate the requested topic.',
        dependsOn: [],
        required: true,
        activation: 'classifier',
      },
    ],
    dependencies: [
      {
        producerUnitId: 'research',
        consumerUnitId: 'curate',
        required: false,
      },
    ],
    subscriptions: [
      {
        id: 'subscription.research-curate',
        producerUnitId: 'research',
        consumerUnitId: 'curate',
        outputType: 'research.result',
        schemaVersion: 1,
        activation: 'subscription',
        active: true,
      },
    ],
  };
}

describe('DomainPlanRecordingService', () => {
  it('stores the final compiled plan, dependencies, and subscriptions', () => {
    const { service } = createServices();
    const ctx = createHarnessContext();

    service.record(ctx, researchPlan());

    expect(ctx.outputs.selectedPlan.map(({ id }) => id)).toEqual(['research']);
    expect(ctx.outputs.domainDependencies).toEqual([
      {
        producerUnitId: 'research',
        consumerUnitId: 'curate',
        required: false,
      },
    ]);
    expect(ctx.outputs.domainSubscriptions).toHaveLength(1);
    expect(ctx.activeDomains).toEqual(['research']);
  });

  it('uses primary summary composition for mixed Vision and Research units', () => {
    const { service } = createServices();
    const ctx = createHarnessContext({
      buffers: [Buffer.from('image')],
      processedMeta: [
        { name: 'image.png', type: 'image/png', hash: 'image-hash' },
      ],
      hasNewImages: true,
    });
    ctx.outputs.intent = createIntentResult({ template: 'describe' });

    service.record(ctx, {
      units: [
        {
          id: 'vision',
          domain: 'vision',
          task: 'Describe the image',
          dependsOn: [],
          required: true,
          activation: 'classifier',
        },
        {
          id: 'research',
          domain: 'research',
          task: 'Research the topic',
          dependsOn: ['vision'],
          required: true,
          activation: 'classifier',
        },
      ],
      dependencies: [],
      subscriptions: [],
    });

    expect(ctx.outputs.intent.template).toBe('summary');
    expect(ctx.outputs.selectedPlan.map((unit) => unit.id)).toEqual([
      'vision',
      'research',
    ]);
  });
});
