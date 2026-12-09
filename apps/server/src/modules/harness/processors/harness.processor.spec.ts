import { Test, TestingModule } from '@nestjs/testing';
import { BullMQLoggerService } from '@triplef/bullmq-logger';
import { CoreLoggerService } from '@triplef/core-logger';
import { SocketIOService } from '@triplef/socketio';
import { Job } from 'bullmq';
import { vi } from 'vitest';

import { LifecycleService } from '../../dead-letter/services/lifecycle.service.js';
import { HarnessJobPayload } from '../dtos/harness-job.dto.js';
import { HarnessContextService } from '../services/context/harness-context.service.js';
import { HarnessStepEngineService } from '../services/engine/harness-step-engine.service.js';
import { ExecuteStepService } from '../services/engine/steps/execute-step.service.js';
import { InterpretStepService } from '../services/engine/steps/interpret-step.service.js';
import { MemoryProfileStepService } from '../services/engine/steps/memory-profile-step.service.js';
import { RespondStepService } from '../services/engine/steps/respond-step.service.js';
import { SanitizeStepService } from '../services/engine/steps/sanitize-step.service.js';
import { VectorizeStepService } from '../services/engine/steps/vectorize-step.service.js';
import { HarnessCancellationService } from '../services/queue/harness-cancellation.service.js';
import { HarnessRunLifecycleService } from '../services/runs/harness-run-lifecycle.service.js';

import { HarnessProcessor } from './harness.processor.js';

class TestHarnessProcessor extends HarnessProcessor {
  testOnCompleted(job: Job<HarnessJobPayload>) {
    return this.onCompleted(job);
  }

  testOnActive(job: Job<HarnessJobPayload>) {
    return this.onActive(job);
  }

  testOnFailed(job: Job<HarnessJobPayload>) {
    return this.onFailed(job);
  }
}

describe('HarnessProcessor', () => {
  let processor: TestHarnessProcessor;
  let contextService: HarnessContextService;
  let stepEngine: HarnessStepEngineService;
  let cancellationService: HarnessCancellationService;
  let runLifecycle: HarnessRunLifecycleService;
  let dlqLifecycleService: LifecycleService;
  let bullMQLogger: BullMQLoggerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TestHarnessProcessor,
        {
          provide: SocketIOService,
          useValue: {
            emit: vi.fn(),
            emitTo: vi.fn(),
          },
        },
        {
          provide: BullMQLoggerService,
          useValue: {
            log: vi.fn(),
            error: vi.fn(),
          },
        },
        {
          provide: CoreLoggerService,
          useValue: {
            log: vi.fn(),
            info: vi.fn(),
            warn: vi.fn(),
            error: vi.fn(),
          },
        },
        {
          provide: HarnessContextService,
          useValue: {
            buildContext: vi.fn().mockResolvedValue({
              requestId: 'req-1',
              outputs: { finalContent: 'response' },
            }),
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
            start: vi.fn(async (job: Job<HarnessJobPayload>) => ({
              requestId: job.data.requestId,
              rootJobId: job.id,
              attempt: job.attemptsMade + 1,
            })),
            finishAndStream: vi.fn(),
            onFailed: vi.fn(),
          },
        },
        {
          provide: InterpretStepService,
          useValue: {
            execute: vi.fn(),
          },
        },
        {
          provide: ExecuteStepService,
          useValue: {
            execute: vi.fn(),
          },
        },
        {
          provide: RespondStepService,
          useValue: {
            execute: vi.fn(),
          },
        },
        {
          provide: SanitizeStepService,
          useValue: {
            execute: vi.fn(),
          },
        },
        {
          provide: MemoryProfileStepService,
          useValue: {
            execute: vi.fn(),
          },
        },
        {
          provide: VectorizeStepService,
          useValue: {
            execute: vi.fn(),
          },
        },
        {
          provide: LifecycleService,
          useValue: {
            onJobCompleted: vi.fn(),
          },
        },
      ],
    }).compile();

    processor = module.get<TestHarnessProcessor>(TestHarnessProcessor);
    contextService = module.get<HarnessContextService>(HarnessContextService);
    stepEngine = module.get<HarnessStepEngineService>(HarnessStepEngineService);
    cancellationService = module.get<HarnessCancellationService>(
      HarnessCancellationService,
    );
    runLifecycle = module.get<HarnessRunLifecycleService>(
      HarnessRunLifecycleService,
    );
    dlqLifecycleService = module.get<LifecycleService>(LifecycleService);
    bullMQLogger = module.get<BullMQLoggerService>(BullMQLoggerService);
  });

  function createJob(
    overrides: Partial<Job<HarnessJobPayload>> = {},
  ): Job<HarnessJobPayload> {
    return {
      name: 'req-1',
      queueName: 'harness',
      id: 'job-1',
      attemptsMade: 1,
      data: {
        kind: 'parent-request',
        requestId: 'req-1',
        meta: [],
        filters: {},
      },
      remove: vi.fn().mockResolvedValue(undefined),
      ...overrides,
    } as Job<HarnessJobPayload>;
  }

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  it('runs context, step engine, and terminal coordination', async () => {
    const job = createJob();

    await processor.process(job);

    expect(contextService.buildContext).toHaveBeenCalledWith(job);
    expect(runLifecycle.start).toHaveBeenCalledWith(job);
    expect(stepEngine.run).toHaveBeenCalled();
    expect(runLifecycle.finishAndStream).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'req-1' }),
      {
        requestId: 'req-1',
        rootJobId: 'job-1',
        attempt: 2,
        status: 'completed',
      },
    );
  });

  it.each([undefined, ''])(
    'delegates failed terminal content outcome for %s',
    async (finalContent) => {
      vi.mocked(contextService.buildContext).mockResolvedValueOnce({
        requestId: 'req-1',
        outputs: { finalContent },
      } as any);

      await processor.process(createJob());

      expect(runLifecycle.finishAndStream).toHaveBeenCalledWith(
        expect.objectContaining({ requestId: 'req-1' }),
        {
          requestId: 'req-1',
          rootJobId: 'job-1',
          attempt: 2,
          status: 'failed',
        },
      );
    },
  );

  it('suppresses completion and failure when cancellation races the response', async () => {
    const controller = new AbortController();
    vi.mocked(cancellationService.register).mockReturnValueOnce(controller);
    vi.mocked(stepEngine.run).mockImplementationOnce(async () => {
      controller.abort(new Error('user-cancelled'));
    });

    await processor.process(createJob());

    expect(runLifecycle.finishAndStream).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'req-1' }),
      expect.objectContaining({ status: 'cancelled' }),
    );
  });

  it('starts before context construction', async () => {
    const error = new Error('context failed');
    const job = createJob({ attemptsMade: 0 });
    vi.mocked(contextService.buildContext).mockRejectedValueOnce(error);

    await expect(processor.process(job)).rejects.toBe(error);
    expect(runLifecycle.start).toHaveBeenCalledWith(job);
    expect(runLifecycle.finishAndStream).not.toHaveBeenCalled();
  });

  it('delegates failed jobs without directly finalizing durable state', async () => {
    const job = createJob({ attemptsMade: 1 });

    await processor.testOnFailed(job);

    expect(runLifecycle.onFailed).toHaveBeenCalledWith(job);
    expect(runLifecycle.finishAndStream).not.toHaveBeenCalled();
  });

  describe('onCompleted', () => {
    it('logs to BullMQ and delegates to LifecycleService', async () => {
      const job = createJob();

      await processor.testOnCompleted(job);

      expect(bullMQLogger.log).toHaveBeenCalledWith(job, 'completed');
      expect(dlqLifecycleService.onJobCompleted).toHaveBeenCalledWith(job);
    });
  });

  describe('onActive', () => {
    it('logs to BullMQ for active jobs', async () => {
      const job = createJob();

      await processor.testOnActive(job);

      expect(bullMQLogger.log).toHaveBeenCalledWith(job, 'active');
    });
  });

  describe('onFailed', () => {
    it('logs failure and delegates to the run lifecycle owner', async () => {
      const job = createJob({ attemptsMade: 1 });

      await processor.testOnFailed(job);

      expect(bullMQLogger.error).toHaveBeenCalledWith(job, 'failed');
      expect(runLifecycle.onFailed).toHaveBeenCalledWith(job);
    });

    it('logs canceled status and delegates to LifecycleService with reason', async () => {
      const job = createJob({
        attemptsMade: 1,
        failedReason: 'canceled by user',
      } as any);

      await processor.testOnFailed(job);

      expect(bullMQLogger.log).toHaveBeenCalledWith(job, 'canceled');
      expect(runLifecycle.onFailed).toHaveBeenCalledWith(job);
    });
  });
});
