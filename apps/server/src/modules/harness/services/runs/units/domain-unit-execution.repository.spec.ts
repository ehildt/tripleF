import { describe, expect, it, vi } from 'vitest';

import type { RunPrismaService } from '../persistence/run-prisma.service.js';

import { DomainUnitExecutionRepository } from './domain-unit-execution.repository.js';
import type { BeginDomainUnitExecutionParams } from './domain-unit-execution.repository.types.js';

const PARAMS: BeginDomainUnitExecutionParams = {
  requestId: 'request-1',
  rootJobId: 'root-1',
  attempt: 1,
  unitId: 'research-1',
  childJobId: 'child-1',
  executionAttempt: 1,
};

function createUnit(overrides: Record<string, unknown> = {}) {
  return {
    requestId: 'request-1',
    unitId: 'research-1',
    domain: 'research',
    childJobId: 'child-1',
    required: true,
    state: 'queued',
    executionAttempt: null,
    run: { status: 'running' },
    ...overrides,
  };
}

function createRepository() {
  const harnessDomainUnit = {
    findFirst: vi.fn(),
    updateMany: vi.fn(),
  };
  const persistence = {
    client: { harnessDomainUnit },
  } as unknown as RunPrismaService;
  return {
    repository: new DomainUnitExecutionRepository(persistence),
    harnessDomainUnit,
  };
}

describe('DomainUnitExecutionRepository', () => {
  it('atomically starts the first worker attempt', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.findFirst
      .mockResolvedValueOnce(createUnit())
      .mockResolvedValueOnce(
        createUnit({ state: 'running', executionAttempt: 1 }),
      );
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 1 });

    const result = await repository.begin(PARAMS);

    expect(result.executionAttempt).toBe(1);
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        childJobId: 'child-1',
        OR: [{ executionAttempt: null }, { executionAttempt: { lt: 1 } }],
        run: {
          is: expect.objectContaining({
            rootJobId: 'root-1',
            attempt: 1,
            cancelRequestedAt: null,
          }),
        },
      }),
      data: { state: 'running', error: null, executionAttempt: 1 },
    });
  });

  it('fences commencement when cancellation arrives after the initial read', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.findFirst.mockResolvedValue(createUnit());
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 0 });

    await expect(repository.begin(PARAMS)).rejects.toThrow(
      'Harness domain child could not start',
    );
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        run: {
          is: expect.objectContaining({
            rootJobId: 'root-1',
            attempt: 1,
            cancelRequestedAt: null,
          }),
        },
      }),
      data: { state: 'running', error: null, executionAttempt: 1 },
    });
  });

  it('rejects a concurrent duplicate of the same worker attempt', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    const running = createUnit({ state: 'running', executionAttempt: 1 });
    harnessDomainUnit.findFirst.mockResolvedValue(running);
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 0 });

    await expect(repository.begin(PARAMS)).rejects.toThrow(
      'Harness domain child could not start',
    );
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledTimes(1);
  });

  it('allows a later BullMQ retry to recover a prior running attempt', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.findFirst
      .mockResolvedValueOnce(
        createUnit({ state: 'running', executionAttempt: 1 }),
      )
      .mockResolvedValueOnce(
        createUnit({ state: 'running', executionAttempt: 2 }),
      );
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 1 });

    const result = await repository.begin({ ...PARAMS, executionAttempt: 2 });

    expect(result.executionAttempt).toBe(2);
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        OR: [{ executionAttempt: null }, { executionAttempt: { lt: 2 } }],
      }),
      data: { state: 'running', error: null, executionAttempt: 2 },
    });
  });

  it('rejects a child from a previous root processing attempt', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.findFirst.mockResolvedValue(null);

    await expect(repository.begin({ ...PARAMS, attempt: 2 })).rejects.toThrow(
      'Harness domain child is stale',
    );
    expect(harnessDomainUnit.findFirst).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        unitId: 'research-1',
        run: { is: { rootJobId: 'root-1', attempt: 2 } },
      },
      include: { run: { select: { status: true } } },
    });
    expect(harnessDomainUnit.updateMany).not.toHaveBeenCalled();
  });

  it('returns completed work read-only', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.findFirst.mockResolvedValue(
      createUnit({ state: 'done', executionAttempt: 1 }),
    );

    await expect(repository.begin(PARAMS)).resolves.toMatchObject({
      state: 'done',
    });
    expect(harnessDomainUnit.updateMany).not.toHaveBeenCalled();
  });

  it('allows completed-root reactive work but fences required work', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.findFirst.mockResolvedValue(
      createUnit({ run: { status: 'completed' } }),
    );

    await expect(repository.begin(PARAMS)).rejects.toThrow(
      'Harness domain child is stale',
    );

    harnessDomainUnit.findFirst
      .mockResolvedValueOnce(
        createUnit({
          required: false,
          run: { status: 'completed' },
        }),
      )
      .mockResolvedValueOnce(
        createUnit({
          required: false,
          state: 'running',
          executionAttempt: 1,
          run: { status: 'completed' },
        }),
      );
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 1 });
    await expect(
      repository.begin({ ...PARAMS, unitId: 'research-1' }),
    ).resolves.toMatchObject({ state: 'running' });
  });

  it('records a fenced child error even if the parent failed first', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.findFirst.mockResolvedValue(
      createUnit({
        state: 'running',
        executionAttempt: 3,
        run: { status: 'failed' },
      }),
    );
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.fail({
        ...PARAMS,
        executionAttempt: 3,
        error: 'research unit research-1: provider unavailable',
      }),
    ).resolves.toBe(true);
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        run: {
          is: expect.objectContaining({
            status: { in: ['running', 'failed'] },
          }),
        },
      }),
      data: {
        state: 'error',
        error: 'research unit research-1: provider unavailable',
      },
    });
  });

  it('records permanent cancellation only for the current worker attempt', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.findFirst.mockResolvedValue(
      createUnit({ state: 'running', executionAttempt: 2 }),
    );
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.cancel({ ...PARAMS, executionAttempt: 2 }),
    ).resolves.toBe(true);
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        OR: [{ executionAttempt: null }, { executionAttempt: 2 }],
      }),
      data: { state: 'cancelled', error: null },
    });
  });

  it('records terminal failure only for the matching or never-started attempt', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.findFirst.mockResolvedValue(
      createUnit({ state: 'running', executionAttempt: 3 }),
    );
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.fail({
        ...PARAMS,
        executionAttempt: 3,
        error: 'provider unavailable',
      }),
    ).resolves.toBe(true);
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        OR: [{ executionAttempt: null }, { executionAttempt: 3 }],
      }),
      data: { state: 'error', error: 'provider unavailable' },
    });
  });
});
