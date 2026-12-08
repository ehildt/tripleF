import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';

import { createStepContextFixture } from '../../test/fixtures/create-step-context.fixture.ts';
import type { TestStepContext, TestStepEngine, TestStepRegistry } from '../../test/fixtures/test-step-engine.model.ts';

import { DynamicStepEngineModule } from './dynamic-step-engine.module.ts';
import { StepEngineService } from './step-engine.service.ts';
import { StepRegistryService } from './step-registry.service.ts';

describe('DynamicStepEngineModule', () => {
  it('returns one shared optionless registration', () => {
    expect(DynamicStepEngineModule.register()).toBe(DynamicStepEngineModule.register());
  });

  it('registers and exports a working engine and registry', async () => {
    const module = await Test.createTestingModule({
      imports: [DynamicStepEngineModule.register()],
    }).compile();
    const registry = module.get<TestStepRegistry>(StepRegistryService);
    const engine = module.get<TestStepEngine>(StepEngineService);
    const execute = vi.fn(async (ctx: TestStepContext) => {
      ctx.events.push('prepare');
    });
    registry.addStep({ id: 'prepare', handler: { execute } });
    const ctx = createStepContextFixture();

    await engine.run(ctx);
    await module.close();

    expect(execute).toHaveBeenCalledOnce();
    expect(ctx.events).toEqual(['prepare']);
    expect(ctx.steps.get('prepare')).toEqual({ status: 'done' });
  });

  it('rethrows the original failure without library logging', async () => {
    const module = await Test.createTestingModule({
      imports: [DynamicStepEngineModule.register()],
    }).compile();
    const registry = module.get<TestStepRegistry>(StepRegistryService);
    const engine = module.get<TestStepEngine>(StepEngineService);
    const failure = new Error('provider diagnostic');
    registry.addStep({
      id: 'prepare',
      handler: {
        execute: async () => {
          throw failure;
        },
      },
    });
    const ctx = createStepContextFixture();

    await expect(engine.run(ctx)).rejects.toBe(failure);
    await module.close();

    expect(ctx.doneReason).toBe('error');
    expect(ctx.steps.get('prepare')).toEqual({
      status: 'error',
      error: failure,
    });
  });
});
