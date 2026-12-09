import { describe, expect, it, vi } from 'vitest';

import type { HarnessDomainRun } from '../../../../generated/prisma/client.js';
import type { HarnessContextService } from '../context/harness-context.service.js';
import type { HarnessContext } from '../context/harness-context.types.js';
import { createHarnessParentInputHash } from '../runs/helpers/create-harness-parent-input-hash.helper.js';

import { DurableParentContextService } from './durable-parent-context.service.js';
import type { ParentCheckpointService } from './parent-checkpoint.service.js';

const PARENT_PAYLOAD = {
  kind: 'parent-request' as const,
  requestId: 'req-1',
  meta: [],
  filters: {},
};

function createRun(parentPayload: unknown = PARENT_PAYLOAD): HarnessDomainRun {
  return {
    requestId: 'req-1',
    rootJobId: 'root-1',
    attempt: 2,
    parentPayload,
  } as HarnessDomainRun;
}

describe('DurableParentContextService', () => {
  it('restores root identity, input hash, receipts, and the immutable checkpoint', async () => {
    const ctx = { requestId: 'req-1', outputs: {} } as HarnessContext;
    const contexts = { buildStoredContext: vi.fn().mockResolvedValue(ctx) };
    const checkpoints = { restore: vi.fn().mockResolvedValue(undefined) };
    const service = new DurableParentContextService(
      contexts as unknown as HarnessContextService,
      checkpoints as unknown as ParentCheckpointService,
    );
    const run = createRun();
    const receipts = [{ unitId: 'research-1' }];

    await expect(service.restore({ run, receipts })).resolves.toBe(ctx);

    const inputHash = createHarnessParentInputHash(PARENT_PAYLOAD);
    expect(contexts.buildStoredContext).toHaveBeenCalledWith(run, undefined);
    expect(ctx.rootJobId).toBe('root-1');
    expect(ctx.runAttempt).toBe(2);
    expect(ctx.inputHash).toBe(inputHash);
    expect(ctx.childReceipts).toBe(receipts);
    expect(checkpoints.restore).toHaveBeenCalledWith(ctx, run, inputHash);
  });

  it('uses the queue payload only to backfill pre-persistence runs', async () => {
    const ctx = { requestId: 'req-1', outputs: {} } as HarnessContext;
    const contexts = { buildStoredContext: vi.fn().mockResolvedValue(ctx) };
    const checkpoints = { restore: vi.fn().mockResolvedValue(undefined) };
    const service = new DurableParentContextService(
      contexts as unknown as HarnessContextService,
      checkpoints as unknown as ParentCheckpointService,
    );
    const run = createRun(null);

    await service.restore({ run, fallbackPayload: PARENT_PAYLOAD });

    expect(contexts.buildStoredContext).toHaveBeenCalledWith(
      run,
      PARENT_PAYLOAD,
    );
    expect(ctx.inputHash).toBe(createHarnessParentInputHash(PARENT_PAYLOAD));
  });
});
