import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createStepContextFixture } from '../../test/fixtures/create-step-context.fixture.ts';
import type { TestStepContext, TestStepEngine, TestStepRegistry } from '../../test/fixtures/test-step-engine.model.ts';

import { DynamicStepEngineModule } from './dynamic-step-engine.module.ts';
import { StepEngineService } from './step-engine.service.ts';
import { StepRegistryService } from './step-registry.service.ts';

describe('StepEngineService', () => {
  let engine: TestStepEngine;
  let registry: TestStepRegistry;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [DynamicStepEngineModule.register()],
    }).compile();

    registry = module.get<TestStepRegistry>(StepRegistryService);
    engine = module.get<TestStepEngine>(StepEngineService);
  });

  it('is provided through NestJS with its registry', () => {
    expect(engine).toBeInstanceOf(StepEngineService);
    expect(registry).toBeInstanceOf(StepRegistryService);
  });

  it('finishes immediately when the context is already done', async () => {
    const execute = vi.fn(async () => undefined);
    registry.addStep({ id: 'prepare', handler: { execute } });
    const ctx = createStepContextFixture({ done: true });

    await engine.run(ctx);

    expect(execute).not.toHaveBeenCalled();
    expect(engine.isFinished(ctx)).toBe(true);
  });

  it('treats done, skipped, and cancelled states as terminal', () => {
    const ctx = createStepContextFixture({
      steps: [
        ['prepare', { status: 'done' }],
        ['optional', { status: 'skipped' }],
        ['respond', { status: 'cancelled' }],
      ],
    });

    expect(engine.isFinished(ctx)).toBe(true);
  });

  it('continues only idle steps whose dependencies are done or skipped', () => {
    registry.addStep({ id: 'prepare', handler: { execute: vi.fn() } }).addStep({
      id: 'respond',
      handler: { execute: vi.fn() },
      dependsOn: ['prepare'],
    });
    const snapshot = registry.createRequestRegistry();
    const ctx = createStepContextFixture({
      steps: [
        ['prepare', { status: 'skipped' }],
        ['respond', { status: 'idle' }],
      ],
    });

    expect(engine.selectNext(ctx, snapshot)).toBe('respond');

    ctx.steps.set('prepare', { status: 'cancelled' });
    expect(engine.selectNext(ctx, snapshot)).toBeUndefined();
  });

  it('reconciles stale context state and executes registered steps to completion', async () => {
    const execute = vi.fn(async (ctx: TestStepContext) => {
      ctx.events.push('prepare');
    });
    registry.addStep({ id: 'prepare', handler: { execute } });
    const ctx = createStepContextFixture({
      steps: [['unreachable', { status: 'running' }]],
    });

    await engine.run(ctx);

    expect(execute).toHaveBeenCalledOnce();
    expect(execute).toHaveBeenCalledWith(ctx);
    expect(ctx.events).toEqual(['prepare']);
    expect(ctx.steps.has('unreachable')).toBe(false);
    expect(ctx.steps.get('prepare')).toEqual({ status: 'done' });
    expect(ctx.done).toBe(false);
  });

  it('runs dependencies in registration order', async () => {
    registry
      .addStep({
        id: 'prepare',
        handler: {
          execute: async (ctx) => {
            ctx.events.push('prepare');
          },
        },
      })
      .addStep({
        id: 'transform',
        handler: {
          execute: async (ctx) => {
            ctx.events.push('transform');
          },
        },
        dependsOn: ['prepare'],
      })
      .addStep({
        id: 'respond',
        handler: {
          execute: async (ctx) => {
            ctx.events.push('respond');
          },
        },
        dependsOn: ['transform'],
      });
    const ctx = createStepContextFixture({ steps: [] });

    await engine.run(ctx);

    expect(ctx.events).toEqual(['prepare', 'transform', 'respond']);
  });

  it('runs core and only the selected domain registry', async () => {
    const primary = vi.fn(async () => undefined);
    const secondary = vi.fn(async () => undefined);
    registry
      .addStep({
        id: 'prepare',
        handler: {
          execute: async (ctx) => {
            ctx.events.push('prepare');
          },
        },
      })
      .addStep({
        id: 'transform',
        handler: { execute: primary },
        dependsOn: ['prepare'],
        domain: 'primary',
      })
      .addStep({
        id: 'respond',
        handler: { execute: secondary },
        dependsOn: ['prepare'],
        domain: 'secondary',
      });
    const ctx = createStepContextFixture({
      activeDomains: ['primary'],
      steps: [],
    });

    await engine.run(ctx);

    expect(primary).toHaveBeenCalledOnce();
    expect(secondary).not.toHaveBeenCalled();
    expect(ctx.steps.has('respond')).toBe(false);
  });

  it('skips a false predicate and lets dependent steps proceed', async () => {
    const skipped = vi.fn(async () => undefined);
    const dependent = vi.fn(async () => undefined);
    registry
      .addStep({
        id: 'optional',
        handler: { execute: skipped },
        domain: 'primary',
        role: 'PrimaryWorker',
        when: () => false,
      })
      .addStep({
        id: 'respond',
        handler: { execute: dependent },
        dependsOn: ['optional'],
        domain: 'primary',
      });
    const ctx = createStepContextFixture({
      activeDomains: ['primary'],
      steps: [],
    });

    await engine.run(ctx);

    expect(skipped).not.toHaveBeenCalled();
    expect(dependent).toHaveBeenCalledOnce();
    expect(ctx.steps.get('optional')).toEqual({ status: 'skipped' });
  });

  it('throws a terminal error when registered dependencies cannot become runnable', async () => {
    const execute = vi.fn(async () => undefined);
    registry.addStep({
      id: 'prepare',
      handler: { execute },
      dependsOn: ['unreachable'],
    });
    const ctx = createStepContextFixture();

    await expect(engine.run(ctx)).rejects.toThrow('No runnable step found');

    expect(execute).not.toHaveBeenCalled();
    expect(ctx.steps.get('prepare')).toEqual({ status: 'idle' });
    expect(ctx.done).toBe(true);
    expect(ctx.doneReason).toBe('error');
  });

  it('rethrows the original failure, records terminal error state, and stops execution', async () => {
    const failure = new Error('provider details');
    const dependent = vi.fn(async () => undefined);
    registry
      .addStep({
        id: 'prepare',
        handler: { execute: vi.fn().mockRejectedValue(failure) },
      })
      .addStep({
        id: 'respond',
        handler: { execute: dependent },
        dependsOn: ['prepare'],
      });
    const ctx = createStepContextFixture({ steps: [] });

    await expect(engine.run(ctx)).rejects.toBe(failure);

    expect(ctx.steps.get('prepare')).toEqual({
      status: 'error',
      error: failure,
    });
    expect(ctx.steps.get('respond')).toEqual({ status: 'idle' });
    expect(ctx.done).toBe(true);
    expect(ctx.doneReason).toBe('error');
    expect(dependent).not.toHaveBeenCalled();
  });

  it('rethrows a structured non-Error provider failure unchanged', async () => {
    const failure = { statusCode: 429, responseBody: 'quota exceeded' };
    registry.addStep({
      id: 'prepare',
      handler: { execute: vi.fn().mockRejectedValue(failure) },
    });
    const ctx = createStepContextFixture();

    await expect(engine.run(ctx)).rejects.toBe(failure);

    expect(ctx.steps.get('prepare')).toEqual({
      status: 'error',
      error: failure,
    });
    expect(ctx.doneReason).toBe('error');
  });

  it('rethrows the original activation-predicate failure', async () => {
    const execute = vi.fn(async () => undefined);
    const failure = new Error('invalid activation state');
    registry.addStep({
      id: 'prepare',
      handler: { execute },
      when: () => {
        throw failure;
      },
    });
    const ctx = createStepContextFixture();

    await expect(engine.run(ctx)).rejects.toBe(failure);

    expect(execute).not.toHaveBeenCalled();
    expect(ctx.steps.get('prepare')).toEqual({
      status: 'error',
      error: failure,
    });
  });

  it('marks an aborted handler as cancelled without recording an error', async () => {
    const abortController = new AbortController();
    const execute = vi.fn(async () => {
      abortController.abort(new Error('user-cancelled'));
      throw abortController.signal.reason;
    });
    registry.addStep({ id: 'prepare', handler: { execute } });
    const ctx = createStepContextFixture({ abortController });

    await engine.run(ctx);

    expect(ctx.steps.get('prepare')).toEqual({ status: 'cancelled' });
    expect(ctx.done).toBe(true);
    expect(ctx.doneReason).toBe('cancelled');
  });

  it('reports a missing registration when a step is executed directly', async () => {
    const ctx = createStepContextFixture();
    const snapshot = registry.createRequestRegistry();

    await expect(engine.execute('prepare', ctx, snapshot)).rejects.toThrow('Unknown step: prepare');

    const state = ctx.steps.get('prepare');
    expect(state).toMatchObject({ status: 'error' });
    if (state?.status !== 'error') throw new Error('Expected error state');
    expect(state.error).toBeInstanceOf(Error);
    expect(state.error).toHaveProperty('message', 'Unknown step: prepare');
    expect(ctx.doneReason).toBe('error');
  });
});
