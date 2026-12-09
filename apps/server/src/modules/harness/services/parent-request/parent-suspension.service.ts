import { Injectable } from '@nestjs/common';
import { Job, WaitingChildrenError } from 'bullmq';

import type { HarnessContext } from '../context/harness-context.types.js';
import { HarnessStepEngineService } from '../engine/harness-step-engine.service.js';

/** Owns BullMQ child receipts, failure resumption, and worker-free suspension. */
@Injectable()
export class ParentSuspensionService {
  /** Read compact child values as hints; PostgreSQL remains authoritative. */
  async readReceipts(job: Job<unknown>): Promise<unknown[]> {
    return Object.values(await job.getChildrenValues());
  }

  /** Apply a required attached-child failure through the parent terminal path. */
  async applyChildFailure(
    job: Job<unknown>,
    ctx: HarnessContext,
  ): Promise<boolean> {
    const failures = await job.getIgnoredChildrenFailures();
    const failure = Object.values(failures)[0];
    if (!failure) return false;
    ctx.done = true;
    ctx.doneReason = 'error';
    ctx.error = `A required domain child failed: ${failure}`;
    return true;
  }

  /** Run normally or suspend the active parent until its required children settle. */
  async run(
    job: Job<unknown>,
    ctx: HarnessContext,
    engine: HarnessStepEngineService,
  ): Promise<void> {
    for (let pass = 0; pass < 2; pass += 1) {
      await engine.run(ctx);
      if (ctx.suspension !== 'domain-children') return;

      if (!job.token)
        throw new Error('Harness parent suspension requires a worker token');

      const waiting = await job.moveToWaitingChildren(job.token);
      if (waiting) throw new WaitingChildrenError();

      if (pass === 1) {
        ctx.done = true;
        ctx.doneReason = 'error';
        ctx.error = 'Required domain units have no remaining activation path';
        return;
      }

      this.resetExecute(ctx);
    }
  }

  private resetExecute(ctx: HarnessContext): void {
    ctx.done = false;
    ctx.doneReason = undefined;
    ctx.suspension = undefined;
    ctx.steps.set('execute', { status: 'idle' });
  }
}
