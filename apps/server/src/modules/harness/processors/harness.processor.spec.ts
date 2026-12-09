import { Test, TestingModule } from '@nestjs/testing';
import { BullMQLoggerService } from '@triplef/bullmq-logger';
import { CoreLoggerService } from '@triplef/core-logger';
import { Job } from 'bullmq';
import { vi } from 'vitest';

import { LifecycleService } from '../../dead-letter/services/lifecycle.service.js';
import { HarnessQueueJobPayload } from '../jobs/harness-job-payload.schema.js';
import { OutputDispatchService } from '../services/execution/dispatch/output-dispatch.service.js';
import { DomainUnitJobExecutionService } from '../services/execution/jobs/domain-unit-job-execution.service.js';
import { ParentRequestExecutionService } from '../services/parent-request/parent-request-execution.service.js';
import { HarnessRunLifecycleService } from '../services/runs/harness-run-lifecycle.service.js';

import { HarnessProcessor } from './harness.processor.js';

class TestHarnessProcessor extends HarnessProcessor {
  testOnCompleted(job: Job<HarnessQueueJobPayload>) {
    return this.onCompleted(job);
  }

  testOnActive(job: Job<HarnessQueueJobPayload>) {
    return this.onActive(job);
  }

  testOnFailed(job: Job<HarnessQueueJobPayload>) {
    return this.onFailed(job);
  }
}

describe('HarnessProcessor', () => {
  let processor: TestHarnessProcessor;
  let parentRequests: ParentRequestExecutionService;
  let domainUnits: DomainUnitJobExecutionService;
  let outputDispatch: OutputDispatchService;
  let runLifecycle: HarnessRunLifecycleService;
  let dlqLifecycleService: LifecycleService;
  let bullMQLogger: BullMQLoggerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TestHarnessProcessor,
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
            info: vi.fn(),
            error: vi.fn(),
          },
        },
        {
          provide: ParentRequestExecutionService,
          useValue: {
            execute: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: DomainUnitJobExecutionService,
          useValue: {
            execute: vi.fn().mockResolvedValue(undefined),
            onFailed: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: OutputDispatchService,
          useValue: { execute: vi.fn().mockResolvedValue(undefined) },
        },
        {
          provide: HarnessRunLifecycleService,
          useValue: {
            onFailed: vi.fn(
              async (_job: Job<unknown>, onChildFailed?: () => Promise<void>) =>
                onChildFailed?.(),
            ),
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
    parentRequests = module.get<ParentRequestExecutionService>(
      ParentRequestExecutionService,
    );
    domainUnits = module.get(DomainUnitJobExecutionService);
    outputDispatch = module.get(OutputDispatchService);
    runLifecycle = module.get<HarnessRunLifecycleService>(
      HarnessRunLifecycleService,
    );
    dlqLifecycleService = module.get<LifecycleService>(LifecycleService);
    bullMQLogger = module.get<BullMQLoggerService>(BullMQLoggerService);
  });

  function createJob(
    overrides: Partial<Job<HarnessQueueJobPayload>> = {},
  ): Job<HarnessQueueJobPayload> {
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
      remove: vi.fn().mockResolvedValue(undefined),
      ...overrides,
    } as Job<HarnessQueueJobPayload>;
  }

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  it('routes parent requests to the parent execution owner', async () => {
    const job = createJob();

    await processor.process(job);

    expect(parentRequests.execute).toHaveBeenCalledWith(job);
  });

  it('routes domain units to the durable child execution owner', async () => {
    const job = createJob({
      data: {
        kind: 'domain-unit',
        requestId: 'req-1',
        rootJobId: 'job-1',
        unitId: 'research-1',
      },
    });

    await processor.process(job);

    expect(domainUnits.execute).toHaveBeenCalledWith(job);
    expect(parentRequests.execute).not.toHaveBeenCalled();
  });

  it('routes output events to dependency joining and consumer dispatch', async () => {
    const job = createJob({
      data: {
        kind: 'output-dispatch',
        requestId: 'req-1',
        rootJobId: 'job-1',
        eventId: 'event-1',
        producerUnitId: 'research-1',
        outputType: 'research.result',
        schemaVersion: 1,
        outputRef: 'req-1/research-1/research.result',
      },
    });

    await processor.process(job);

    expect(outputDispatch.execute).toHaveBeenCalledWith(job);
    expect(parentRequests.execute).not.toHaveBeenCalled();
  });

  it('normalizes a legacy parent envelope before routing', async () => {
    const job = createJob();
    job.data = {
      meta: [],
      filters: { requestId: 'req-legacy' },
    } as unknown as HarnessQueueJobPayload;

    await processor.process(job);

    expect(parentRequests.execute).toHaveBeenCalledWith(job);
  });

  it.each<HarnessQueueJobPayload>([
    {
      kind: 'response-completion',
      requestId: 'req-1',
      rootJobId: 'job-1',
    },
  ])('rejects inactive $kind jobs without executing a parent', async (data) => {
    const job = createJob({ data });

    await expect(processor.process(job)).rejects.toThrow(
      `Harness job kind is not active: ${data.kind}`,
    );
    expect(parentRequests.execute).not.toHaveBeenCalled();
  });

  it('rejects invalid payloads before parent execution', async () => {
    const job = createJob();
    job.data = {
      kind: 'parent-request',
      meta: [],
      filters: {},
    } as unknown as HarnessQueueJobPayload;

    await expect(processor.process(job)).rejects.toThrow();
    expect(parentRequests.execute).not.toHaveBeenCalled();
  });

  it('delegates failed jobs without executing parent finalization', async () => {
    const job = createJob({ attemptsMade: 1 });

    await processor.testOnFailed(job);

    expect(runLifecycle.onFailed).toHaveBeenCalledWith(
      job,
      expect.any(Function),
    );
    expect(domainUnits.onFailed).toHaveBeenCalledWith(job);
    expect(parentRequests.execute).not.toHaveBeenCalled();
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
      expect(domainUnits.onFailed).toHaveBeenCalledWith(job);
      expect(runLifecycle.onFailed).toHaveBeenCalledWith(
        job,
        expect.any(Function),
      );
    });

    it('logs canceled status and delegates the failed job', async () => {
      const job = createJob({
        attemptsMade: 1,
        failedReason: 'canceled by user',
      });

      await processor.testOnFailed(job);

      expect(bullMQLogger.log).toHaveBeenCalledWith(job, 'canceled');
      expect(domainUnits.onFailed).toHaveBeenCalledWith(job);
      expect(runLifecycle.onFailed).toHaveBeenCalledWith(
        job,
        expect.any(Function),
      );
    });
  });
});
