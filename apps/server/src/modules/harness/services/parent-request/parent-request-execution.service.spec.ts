import { Test, TestingModule } from '@nestjs/testing';
import { CoreLoggerService } from '@triplef/core-logger';
import { Job } from 'bullmq';
import { vi } from 'vitest';

import { HarnessJobPayload } from '../../dtos/harness-job.dto.js';
import { HarnessContextService } from '../context/harness-context.service.js';
import type { HarnessContext } from '../context/harness-context.types.js';
import { HarnessStepEngineService } from '../engine/harness-step-engine.service.js';
import { HarnessCancellationService } from '../queue/harness-cancellation.service.js';
import { HarnessRunLifecycleService } from '../runs/harness-run-lifecycle.service.js';

import { ParentCheckpointService } from './parent-checkpoint.service.js';
import { ParentRequestExecutionService } from './parent-request-execution.service.js';

describe('ParentRequestExecutionService', () => {
  let service: ParentRequestExecutionService;
  let contextService: HarnessContextService;
  let stepEngine: HarnessStepEngineService;
  let cancellationService: HarnessCancellationService;
  let runLifecycle: HarnessRunLifecycleService;
  let checkpoints: ParentCheckpointService;
  let context: HarnessContext;

  beforeEach(async () => {
    context = {
      requestId: 'req-1',
      outputs: { finalContent: 'response' },
    } as HarnessContext;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ParentRequestExecutionService,
        {
          provide: CoreLoggerService,
          useValue: {
            info: vi.fn(),
          },
        },
        {
          provide: HarnessContextService,
          useValue: {
            buildContext: vi.fn(async () => context),
          },
        },
        {
          provide: HarnessStepEngineService,
          useValue: {
            run: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: HarnessCancellationService,
          useValue: {
            register: vi.fn().mockReturnValue(new AbortController()),
            deregister: vi.fn(),
          },
        },
        {
          provide: HarnessRunLifecycleService,
          useValue: {
            start: vi.fn(async (job: Job<unknown>) => ({
              requestId: 'req-1',
              rootJobId: job.id,
              attempt: job.attemptsMade + 1,
              interpretation: null,
            })),
            finishAndStream: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: ParentCheckpointService,
          useValue: { restore: vi.fn().mockResolvedValue(false) },
        },
      ],
    }).compile();

    service = module.get<ParentRequestExecutionService>(
      ParentRequestExecutionService,
    );
    contextService = module.get<HarnessContextService>(HarnessContextService);
    stepEngine = module.get<HarnessStepEngineService>(HarnessStepEngineService);
    cancellationService = module.get<HarnessCancellationService>(
      HarnessCancellationService,
    );
    runLifecycle = module.get<HarnessRunLifecycleService>(
      HarnessRunLifecycleService,
    );
    checkpoints = module.get<ParentCheckpointService>(ParentCheckpointService);
  });

  function createJob(
    overrides: Partial<Job<HarnessJobPayload>> = {},
  ): Job<HarnessJobPayload> {
    return {
      name: 'untrusted-job-name',
      queueName: 'harness',
      id: 'job-1',
      attemptsMade: 1,
      data: {
        kind: 'parent-request',
        requestId: 'req-1',
        meta: [],
        filters: {},
      },
      ...overrides,
    } as Job<HarnessJobPayload>;
  }

  it('runs context, step engine, and terminal coordination', async () => {
    const job = createJob();

    await service.execute(job);

    expect(runLifecycle.start).toHaveBeenCalledWith(job);
    expect(contextService.buildContext).toHaveBeenCalledWith(job);
    expect(context.rootJobId).toBe('job-1');
    expect(context.runAttempt).toBe(2);
    expect(context.abortSignal).toBeDefined();
    expect(stepEngine.run).toHaveBeenCalledWith(context);
    expect(checkpoints.restore).toHaveBeenCalledWith(
      context,
      expect.objectContaining({ rootJobId: 'job-1', attempt: 2 }),
      expect.any(String),
    );
    expect(context.inputHash).toMatch(/^[a-f0-9]{64}$/);
    expect(cancellationService.deregister).toHaveBeenCalledWith('req-1', {
      quiet: true,
    });
    expect(runLifecycle.finishAndStream).toHaveBeenCalledWith(context, {
      requestId: 'req-1',
      rootJobId: 'job-1',
      attempt: 2,
      status: 'completed',
    });
  });

  it.each([undefined, ''])(
    'delegates failed terminal content outcome for %s',
    async (finalContent) => {
      context.outputs.finalContent = finalContent;

      await service.execute(createJob());

      expect(runLifecycle.finishAndStream).toHaveBeenCalledWith(context, {
        requestId: 'req-1',
        rootJobId: 'job-1',
        attempt: 2,
        status: 'failed',
      });
    },
  );

  it('uses cancelled status when cancellation races the response', async () => {
    const controller = new AbortController();
    vi.mocked(cancellationService.register).mockReturnValueOnce(controller);
    vi.mocked(stepEngine.run).mockImplementationOnce(async () => {
      controller.abort(new Error('user-cancelled'));
    });

    await service.execute(createJob());

    expect(runLifecycle.finishAndStream).toHaveBeenCalledWith(
      context,
      expect.objectContaining({ status: 'cancelled' }),
    );
  });

  it('starts before context construction', async () => {
    const error = new Error('context failed');
    const job = createJob({ attemptsMade: 0 });
    vi.mocked(contextService.buildContext).mockRejectedValueOnce(error);

    await expect(service.execute(job)).rejects.toBe(error);
    expect(runLifecycle.start).toHaveBeenCalledWith(job);
    expect(cancellationService.register).not.toHaveBeenCalled();
    expect(runLifecycle.finishAndStream).not.toHaveBeenCalled();
  });

  it('deregisters cancellation and preserves engine failures', async () => {
    const error = new Error('engine failed');
    vi.mocked(stepEngine.run).mockRejectedValueOnce(error);

    await expect(service.execute(createJob())).rejects.toBe(error);
    expect(cancellationService.deregister).toHaveBeenCalledWith('req-1', {
      quiet: true,
    });
    expect(runLifecycle.finishAndStream).not.toHaveBeenCalled();
  });
});
