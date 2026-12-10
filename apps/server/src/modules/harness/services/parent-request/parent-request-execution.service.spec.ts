import { Test, TestingModule } from '@nestjs/testing';
import { CoreLoggerService } from '@triplef/core-logger';
import { Job, WaitingChildrenError } from 'bullmq';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { HarnessJobPayload } from '../../dtos/harness-job.dto.js';
import type { HarnessContext } from '../context/harness-context.types.js';
import { HarnessStepEngineService } from '../engine/harness-step-engine.service.js';
import { PublicationRecoveryService } from '../publication/publication-recovery.service.js';
import { HarnessCancellationService } from '../queue/harness-cancellation.service.js';
import { HarnessRunLifecycleService } from '../runs/lifecycle/harness-run-lifecycle.service.js';

import { DurableParentContextService } from './durable-parent-context.service.js';
import { ParentAssistantResponsePublicationService } from './parent-assistant-response-publication.service.js';
import { ParentRequestExecutionService } from './parent-request-execution.service.js';
import { ParentSuspensionService } from './parent-suspension.service.js';

describe('ParentRequestExecutionService', () => {
  let service: ParentRequestExecutionService;
  let parentContext: DurableParentContextService;
  let stepEngine: HarnessStepEngineService;
  let cancellationService: HarnessCancellationService;
  let runLifecycle: HarnessRunLifecycleService;
  let suspension: ParentSuspensionService;
  let publicationRecovery: PublicationRecoveryService;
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
          useValue: { info: vi.fn(), warn: vi.fn() },
        },
        {
          provide: ParentAssistantResponsePublicationService,
          useValue: { publish: vi.fn().mockResolvedValue(false) },
        },
        {
          provide: DurableParentContextService,
          useValue: { restore: vi.fn(async () => context) },
        },
        {
          provide: HarnessStepEngineService,
          useValue: { run: vi.fn().mockResolvedValue(undefined) },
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
              createdAt: new Date('2026-12-10T00:00:00.000Z'),
            })),
            finishAndStream: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: PublicationRecoveryService,
          useValue: { reconcile: vi.fn().mockResolvedValue(undefined) },
        },
        {
          provide: ParentSuspensionService,
          useValue: {
            readReceipts: vi.fn().mockResolvedValue([]),
            applyChildFailure: vi.fn().mockResolvedValue(false),
            run: vi.fn(async (_job, ctx, engine) => engine.run(ctx)),
          },
        },
      ],
    }).compile();

    service = module.get(ParentRequestExecutionService);
    parentContext = module.get(DurableParentContextService);
    stepEngine = module.get(HarnessStepEngineService);
    cancellationService = module.get(HarnessCancellationService);
    runLifecycle = module.get(HarnessRunLifecycleService);
    suspension = module.get(ParentSuspensionService);
    publicationRecovery = module.get(PublicationRecoveryService);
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

  it('restores durable context, runs suspension coordination, and finishes once', async () => {
    const job = createJob();

    await service.execute(job);

    const run = expect.objectContaining({ rootJobId: 'job-1', attempt: 2 });
    expect(runLifecycle.start).toHaveBeenCalledWith(job);
    expect(suspension.readReceipts).toHaveBeenCalledWith(job);
    expect(publicationRecovery.reconcile).toHaveBeenCalledWith('commit');
    expect(parentContext.restore).toHaveBeenCalledWith({
      run,
      fallbackPayload: job.data,
      receipts: [],
    });
    expect(context.abortSignal).toBeDefined();
    expect(suspension.run).toHaveBeenCalledWith(job, context, stepEngine);
    expect(stepEngine.run).toHaveBeenCalledWith(context);
    expect(cancellationService.deregister).toHaveBeenCalledWith('req-1', {
      quiet: true,
    });
    expect(runLifecycle.finishAndStream).toHaveBeenCalledWith(context, {
      requestId: 'req-1',
      rootJobId: 'job-1',
      attempt: 2,
      status: 'completed',
    });
    expect(runLifecycle.finishAndStream).toHaveBeenCalledTimes(1);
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

  it('starts before durable context construction', async () => {
    const error = new Error('context failed');
    const job = createJob({ attemptsMade: 0 });
    vi.mocked(parentContext.restore).mockRejectedValueOnce(error);

    await expect(service.execute(job)).rejects.toBe(error);
    expect(runLifecycle.start).toHaveBeenCalledWith(job);
    expect(cancellationService.register).not.toHaveBeenCalled();
    expect(runLifecycle.finishAndStream).not.toHaveBeenCalled();
  });

  it('preserves commit recovery failure for BullMQ retry without terminal streaming', async () => {
    const error = new Error('outbox relay unavailable');
    vi.mocked(publicationRecovery.reconcile).mockRejectedValueOnce(error);

    await expect(service.execute(createJob())).rejects.toBe(error);
    expect(suspension.run).not.toHaveBeenCalled();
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

  it('releases the worker for BullMQ suspension without terminal streaming', async () => {
    const error = new WaitingChildrenError();
    vi.mocked(suspension.run).mockRejectedValueOnce(error);

    await expect(service.execute(createJob())).rejects.toBe(error);
    expect(cancellationService.deregister).toHaveBeenCalledWith('req-1', {
      quiet: true,
    });
    expect(runLifecycle.finishAndStream).not.toHaveBeenCalled();
  });

  it('skips classification and execution when durable cancellation was already requested', async () => {
    vi.mocked(runLifecycle.start).mockResolvedValueOnce({
      requestId: 'req-1',
      rootJobId: 'job-1',
      attempt: 2,
      cancelRequestedAt: new Date(),
      cancelReason: 'user-cancelled',
    } as never);

    await service.execute(createJob());

    expect(suspension.applyChildFailure).not.toHaveBeenCalled();
    expect(suspension.run).not.toHaveBeenCalled();
    expect(stepEngine.run).not.toHaveBeenCalled();
    expect(runLifecycle.finishAndStream).toHaveBeenCalledWith(
      context,
      expect.objectContaining({ status: 'cancelled' }),
    );
  });

  it('combines the worker cancellation signal with the local request controller', async () => {
    const worker = new AbortController();
    worker.abort(new Error('user-cancelled'));

    await service.execute(createJob(), worker.signal);

    expect(context.abortSignal.aborted).toBe(true);
    expect(suspension.run).not.toHaveBeenCalled();
    expect(runLifecycle.finishAndStream).toHaveBeenCalledWith(
      context,
      expect.objectContaining({ status: 'cancelled' }),
    );
  });

  it('lets the parent own a required child failure response', async () => {
    vi.mocked(suspension.applyChildFailure).mockImplementationOnce(
      async (_job, ctx) => {
        ctx.done = true;
        ctx.doneReason = 'error';
        ctx.error = 'required child failed';
        return true;
      },
    );

    await service.execute(createJob());

    expect(suspension.run).not.toHaveBeenCalled();
    expect(runLifecycle.finishAndStream).toHaveBeenCalledWith(
      context,
      expect.objectContaining({ status: 'failed' }),
    );
    expect(runLifecycle.finishAndStream).toHaveBeenCalledTimes(1);
  });
});
