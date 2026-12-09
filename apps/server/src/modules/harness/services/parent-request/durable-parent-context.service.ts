import { Injectable } from '@nestjs/common';

import { HarnessContextService } from '../context/harness-context.service.js';
import type { HarnessContext } from '../context/harness-context.types.js';
import { createHarnessParentInputHash } from '../runs/helpers/create-harness-parent-input-hash.helper.js';

import type { RestoreDurableParentContextParams } from './durable-parent-context.service.types.js';
import { ParentCheckpointService } from './parent-checkpoint.service.js';

/** Rebuilds identical parent state for initial, resumed, and child execution. */
@Injectable()
export class DurableParentContextService {
  constructor(
    private readonly contexts: HarnessContextService,
    private readonly checkpoints: ParentCheckpointService,
  ) {}

  /** Restore durable input, root identity, receipts, and the immutable checkpoint. */
  async restore(
    params: RestoreDurableParentContextParams,
  ): Promise<HarnessContext> {
    const inputHash = createHarnessParentInputHash(
      params.run.parentPayload ?? params.fallbackPayload,
    );

    const ctx = await this.contexts.buildStoredContext(
      params.run,
      params.fallbackPayload,
    );

    ctx.rootJobId = params.run.rootJobId;
    ctx.runAttempt = params.run.attempt;
    ctx.inputHash = inputHash;
    ctx.childReceipts = params.receipts ?? [];

    await this.checkpoints.restore(ctx, params.run, inputHash);
    return ctx;
  }
}
