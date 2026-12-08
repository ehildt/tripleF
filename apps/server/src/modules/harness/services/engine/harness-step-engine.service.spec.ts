import { Test, TestingModule } from '@nestjs/testing';
import { CoreLoggerService } from '@triplef/core-logger';
import type { StepState } from '@triplef/dynamic-step-engine';
import { vi } from 'vitest';

import { HarnessContext } from '../context/harness-context.types.js';

import { StepHandler } from './harness-step.interface.js';
import type { StepId } from './harness-step.types.js';
import { HarnessStepEngineService } from './harness-step-engine.service.js';
import { HarnessStepRegistryService } from './harness-step-registry.service.js';

function createContext(partial: Partial<HarnessContext> = {}): HarnessContext {
  return {
    requestId: 'req-1',
    filters: {},
    model: 'model',
    request: { messages: [], options: {}, model: 'model', keep_alive: '5m' },
    processedMeta: [],
    buffers: [],
    stream: false,
    abortSignal: new AbortController().signal,
    activeDomains: [],
    steps: new Map<StepId, StepState>([['interpret', { status: 'idle' }]]),
    outputs: {
      toolResults: [],
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
    },
    done: false,
    ...partial,
  } as HarnessContext;
}

describe('HarnessStepEngineService', () => {
  let service: HarnessStepEngineService;
  let registryService: HarnessStepRegistryService;
  let logger: CoreLoggerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HarnessStepEngineService,
        HarnessStepRegistryService,
        {
          provide: CoreLoggerService,
          useValue: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
        },
      ],
    }).compile();

    service = module.get<HarnessStepEngineService>(HarnessStepEngineService);
    registryService = module.get<HarnessStepRegistryService>(
      HarnessStepRegistryService,
    );
    logger = module.get<CoreLoggerService>(CoreLoggerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns true from isFinished when ctx.done is set', () => {
    const ctx = createContext({ done: true });
    expect(service.isFinished(ctx)).toBe(true);
  });

  it('returns true from isFinished when all steps are done', () => {
    const ctx = createContext({
      steps: new Map<StepId, StepState>([['interpret', { status: 'done' }]]),
    });
    expect(service.isFinished(ctx)).toBe(true);
  });

  it('returns false from isFinished when a step is not done', () => {
    const ctx = createContext();
    expect(service.isFinished(ctx)).toBe(false);
  });

  it('selects the next idle step with satisfied dependencies', () => {
    const ctx = createContext();
    registryService.addStep({
      id: 'interpret',
      handler: { execute: vi.fn() },
    });
    expect(
      service.selectNext(ctx, registryService.createRequestRegistry()),
    ).toBe('interpret');
  });

  it('returns undefined when no idle step is runnable', () => {
    const ctx = createContext({
      steps: new Map<StepId, StepState>([['interpret', { status: 'done' }]]),
    });
    registryService.addStep({
      id: 'interpret',
      handler: { execute: vi.fn() },
    });
    expect(
      service.selectNext(ctx, registryService.createRequestRegistry()),
    ).toBeUndefined();
  });

  it('runs a step to completion', async () => {
    const execute = vi.fn();
    const ctx = createContext();
    registryService.addStep({
      id: 'interpret',
      handler: { execute } satisfies StepHandler,
    });

    await service.run(ctx);

    expect(execute).toHaveBeenCalledWith(ctx);
    expect(ctx.steps.get('interpret')).toEqual({ status: 'done' });
    expect(ctx.done).toBe(false);
  });

  it('marks context as error when a step throws', async () => {
    const failure = new Error('step failed');
    const execute = vi.fn().mockRejectedValue(failure);
    const ctx = createContext();
    registryService.addStep({
      id: 'interpret',
      handler: { execute } satisfies StepHandler,
    });

    await service.run(ctx);

    expect(ctx.steps.get('interpret')).toEqual({
      status: 'error',
      error: failure,
    });
    expect(ctx.done).toBe(true);
    expect(ctx.doneReason).toBe('error');
    expect(ctx.error).toBe('step failed');
    expect(logger.error).toHaveBeenCalledWith(HarnessStepEngineService.name, {
      msg: 'Harness step failed',
      requestId: ctx.requestId,
      step: 'interpret',
      err: failure,
    });
  });

  it('preserves provider-aware error translation at the harness boundary', async () => {
    const failure = {
      statusCode: 429,
      responseBody: JSON.stringify({
        error: { message: 'Monthly quota exceeded' },
      }),
    };
    const execute = vi.fn().mockRejectedValue(failure);
    const ctx = createContext();
    registryService.addStep({
      id: 'interpret',
      handler: { execute } satisfies StepHandler,
    });

    await service.run(ctx);

    expect(ctx.doneReason).toBe('error');
    expect(ctx.error).toBe('429 — Monthly quota exceeded');
    expect(ctx.steps.get('interpret')).toEqual({
      status: 'error',
      error: failure,
    });
  });

  it('retains exception behavior for registry catalog defects', async () => {
    const ctx = createContext({ activeDomains: ['research'] });

    await expect(service.run(ctx)).rejects.toThrow(
      'Unknown step registry: research',
    );
    expect(ctx.error).toBeUndefined();
  });

  it('logs no-runnable failures at the application boundary', async () => {
    const execute = vi.fn();
    const ctx = createContext();
    registryService.addStep({
      id: 'interpret',
      handler: { execute } satisfies StepHandler,
      dependsOn: ['domain:assistant'],
    });

    await service.run(ctx);

    expect(execute).not.toHaveBeenCalled();
    expect(ctx.doneReason).toBe('error');
    expect(ctx.error).toBe('No runnable step found');
    expect(logger.error).toHaveBeenCalledWith(HarnessStepEngineService.name, {
      msg: 'Harness step failed',
      requestId: ctx.requestId,
      step: 'engine',
      err: expect.any(Error),
    });
  });

  it('marks an aborted step as cancelled without reporting an error', async () => {
    const controller = new AbortController();
    const execute = vi.fn().mockImplementation(() => {
      controller.abort(new Error('user-cancelled'));
      return Promise.reject(controller.signal.reason);
    });
    const ctx = createContext({ abortSignal: controller.signal });
    registryService.addStep({
      id: 'interpret',
      handler: { execute } satisfies StepHandler,
    });

    await service.run(ctx);

    expect(ctx.steps.get('interpret')).toEqual({ status: 'cancelled' });
    expect(ctx.done).toBe(true);
    expect(ctx.doneReason).toBe('cancelled');
    expect(ctx.error).toBeUndefined();
  });

  it('runs core and only the selected domain registry', async () => {
    const interpret = vi.fn();
    const assistant = vi.fn();
    const research = vi.fn();
    registryService
      .addStep({ id: 'interpret', handler: { execute: interpret } })
      .addStep({
        id: 'domain:assistant',
        handler: { execute: assistant },
        dependsOn: ['interpret'],
        domain: 'assistant',
      })
      .addStep({
        id: 'domain:research',
        handler: { execute: research },
        dependsOn: ['interpret'],
        domain: 'research',
      });
    const ctx = createContext({
      activeDomains: ['assistant'],
      steps: new Map(),
    });

    await service.run(ctx);

    expect(interpret).toHaveBeenCalledOnce();
    expect(assistant).toHaveBeenCalledOnce();
    expect(research).not.toHaveBeenCalled();
    expect(ctx.steps.has('domain:research')).toBe(false);
  });
});
