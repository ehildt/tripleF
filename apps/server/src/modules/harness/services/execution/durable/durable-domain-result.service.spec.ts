import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../../../generated/prisma/client.js';
import type { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import type { DomainRegistryService } from '../../../domains/registry/domain-registry.service.js';
import { createHarnessContext } from '../../engine/steps/test-fixtures/create-harness-context.fixture.js';
import type { HandoffRepository } from '../../publication/handoff.repository.js';
import type { DomainPlanRepository } from '../../runs/plan/domain-plan.repository.js';

import { createDomainUnitChildReceipt } from './helpers/create-domain-unit-child-receipt.helper.js';
import { createDomainUnitExecutionSnapshot } from './helpers/create-domain-unit-execution-snapshot.helper.js';
import { createDomainDefinitionFixture } from './test-fixtures/create-domain-definition.fixture.js';
import { createDomainUnitExecutionRecordFixture } from './test-fixtures/create-domain-unit-execution-record.fixture.js';
import { DurableDomainResultService } from './durable-domain-result.service.js';

function createCompletedUnit() {
  const record = createDomainUnitExecutionRecordFixture();
  return {
    record,
    unit: {
      unitId: 'vision-1',
      domain: 'vision',
      state: 'done',
      outputRef: record.event.outputRef,
      executionResult: createDomainUnitExecutionSnapshot(
        record,
      ) as unknown as Prisma.JsonValue,
    },
    handoff: {
      requestId: 'req-1',
      producerUnitId: 'vision-1',
      producerDomain: 'vision',
      outputType: 'vision.result',
      schemaVersion: 1,
      outputRef: record.event.outputRef,
      payload: record.result.output as Prisma.JsonValue,
    },
  };
}

describe('DurableDomainResultService', () => {
  const runs = { listUnits: vi.fn() };
  const publications = { findHandoff: vi.fn() };
  const domains = { getSnapshot: vi.fn() };
  const objectStorage = { downloadBuffers: vi.fn() };
  const service = new DurableDomainResultService(
    runs as unknown as DomainPlanRepository,
    publications as unknown as HandoffRepository,
    domains as unknown as DomainRegistryService,
    objectStorage as unknown as ObjectStorageService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    runs.listUnits.mockResolvedValue([]);
    domains.getSnapshot.mockReturnValue({
      registrations: [
        { registration: { definition: createDomainDefinitionFixture() } },
      ],
    });
    objectStorage.downloadBuffers.mockResolvedValue({
      buffers: [Buffer.from('image')],
      keptMeta: [{ name: 'image.png', type: 'image/png', hash: 'hash-1' }],
    });
  });

  it('restores a validated record, receipt, and aligned Vision artifacts', async () => {
    const { record, unit, handoff } = createCompletedUnit();
    runs.listUnits.mockResolvedValue([unit]);
    publications.findHandoff.mockResolvedValue(handoff);
    const ctx = createHarnessContext({
      rootJobId: 'root-1',
      sessionId: 'session-1',
      filters: { conversationId: 'conversation-1' },
    });
    const receipt = createDomainUnitChildReceipt({
      requestId: 'req-1',
      rootJobId: 'root-1',
      record,
    });

    const records = await service.restore({ ctx, receipts: [receipt] });

    expect(records.get('vision-1')?.result.output).toEqual(
      record.result.output,
    );
    expect(records.get('vision-1')?.result.effects?.buffers).toEqual([
      Buffer.from('image'),
    ]);
    expect(objectStorage.downloadBuffers).toHaveBeenCalledWith(
      'session-1',
      'conversation-1',
      record.result.effects?.processedMeta,
    );
  });

  it('skips unfinished units without reading handoffs', async () => {
    runs.listUnits.mockResolvedValue([
      {
        unitId: 'vision-1',
        domain: 'vision',
        state: 'pending',
        outputRef: null,
        executionResult: null,
      },
    ]);

    const records = await service.restore({ ctx: createHarnessContext() });

    expect(records.size).toBe(0);
    expect(publications.findHandoff).not.toHaveBeenCalled();
  });

  it('rejects a missing or expired durable handoff', async () => {
    const { unit } = createCompletedUnit();
    runs.listUnits.mockResolvedValue([unit]);
    publications.findHandoff.mockResolvedValue(null);

    await expect(
      service.restore({ ctx: createHarnessContext() }),
    ).rejects.toThrow(
      'Durable domain handoff is missing or expired for vision-1',
    );
  });

  it('rejects partial artifact downloads before returning the record', async () => {
    const { unit, handoff } = createCompletedUnit();
    runs.listUnits.mockResolvedValue([unit]);
    publications.findHandoff.mockResolvedValue(handoff);
    objectStorage.downloadBuffers.mockResolvedValue({
      buffers: [],
      keptMeta: [],
    });

    await expect(
      service.restore({ ctx: createHarnessContext() }),
    ).rejects.toThrow('Durable Vision artifacts are incomplete for vision-1');
  });
});
