import { Injectable } from '@nestjs/common';

import {
  type HarnessDomainRun,
  Prisma,
} from '../../../../generated/prisma/client.js';

import { createHarnessParentInputHash } from './helpers/create-harness-parent-input-hash.helper.js';
import { DomainPlanRepository } from './domain-plan.repository.js';
import { HarnessInterpretationCheckpointSchema } from './harness-run-checkpoint.schema.js';
import type {
  CorrectHarnessStreamingFailureParams,
  FinishHarnessDomainRunParams,
  HarnessDomainRunFinishResult,
  StartHarnessDomainRunParams,
} from './run-lifecycle.repository.types.js';
import { RunPrismaService } from './run-prisma.service.js';

/** Owns durable root acquisition, retry, terminal transitions, and run reads. */
@Injectable()
export class RunLifecycleRepository {
  constructor(
    private readonly persistence: RunPrismaService,
    private readonly plans: DomainPlanRepository,
  ) {}

  /** Start or resume only the matching root job and monotonic attempt. */
  async start(params: StartHarnessDomainRunParams): Promise<HarnessDomainRun> {
    if (!Number.isInteger(params.attempt) || params.attempt < 1)
      throw new Error('Harness run attempt must be a positive integer');

    const now = new Date();
    const parentPayload = JSON.parse(
      JSON.stringify(params.parentPayload),
    ) as Prisma.InputJsonValue;

    return this.persistence.transaction(async (transaction) => {
      await transaction.harnessDomainRun.createMany({
        data: {
          requestId: params.requestId,
          rootJobId: params.rootJobId,
          attempt: params.attempt,
          status: 'running',
          startedAt: now,
          parentPayload,
        },
        skipDuplicates: true,
      });

      const locked = await transaction.$queryRaw<HarnessDomainRun[]>`
        SELECT *
        FROM "harness_domain_run"
        WHERE "requestId" = ${params.requestId}
        FOR UPDATE
      `;

      const run = locked[0];

      if (!run)
        throw new Error(
          `Harness domain run could not be started for request ${params.requestId}`,
        );

      if (run.rootJobId !== params.rootJobId) {
        if (run.status !== 'failed' || params.attempt !== 1)
          throw new Error(
            `Harness domain run root job mismatch for request ${params.requestId}`,
          );

        return this.resumeFailedWithFreshRoot(transaction, run, params, now);
      }

      const hasParentPayload =
        run.parentPayload !== null && run.parentPayload !== undefined;
      if (
        hasParentPayload &&
        createHarnessParentInputHash(run.parentPayload) !== params.inputHash
      )
        throw new Error(
          `Harness domain run input mismatch for request ${params.requestId}`,
        );

      if (run.attempt > params.attempt)
        throw new Error(
          `Harness domain run attempt is stale for request ${params.requestId}`,
        );

      const terminal =
        run.status === 'completed' ||
        run.status === 'failed' ||
        run.status === 'cancelled';

      const automaticFailureRetry =
        run.status === 'failed' && params.attempt > run.attempt;

      if (terminal && !automaticFailureRetry)
        throw new Error(
          `Harness domain run is already terminal for request ${params.requestId}`,
        );

      if (run.attempt === params.attempt && run.status === 'running') {
        if (hasParentPayload) return run;
        return transaction.harnessDomainRun.update({
          where: { requestId: params.requestId },
          data: { parentPayload },
        });
      }

      return transaction.harnessDomainRun.update({
        where: { requestId: params.requestId },
        data: {
          attempt: params.attempt,
          status: 'running',
          startedAt: now,
          finishedAt: null,
          parentPayload,
        },
      });
    });
  }

  /** Preserve unchanged DLQ replay or clear stale edited topology atomically. */
  private async resumeFailedWithFreshRoot(
    transaction: Prisma.TransactionClient,
    run: HarnessDomainRun,
    params: StartHarnessDomainRunParams,
    now: Date,
  ): Promise<HarnessDomainRun> {
    const checkpoint =
      run.interpretation === null
        ? null
        : HarnessInterpretationCheckpointSchema.safeParse(run.interpretation);

    const hasStoredPlan =
      run.planVersion !== null ||
      run.planHash !== null ||
      run.interpretation !== null;

    const matchingInput =
      checkpoint?.success === true &&
      checkpoint.data.inputHash === params.inputHash;

    const resetPlan = hasStoredPlan && !matchingInput;

    if (resetPlan) await this.plans.reset(transaction, params.requestId);
    else if (hasStoredPlan && matchingInput)
      await this.plans.resetUnfinished(transaction, {
        requestId: params.requestId,
        rootJobId: params.rootJobId,
      });

    const parentPayload = JSON.parse(
      JSON.stringify(params.parentPayload),
    ) as Prisma.InputJsonValue;

    return transaction.harnessDomainRun.update({
      where: { requestId: params.requestId },
      data: {
        rootJobId: params.rootJobId,
        attempt: 1,
        status: 'running',
        startedAt: now,
        finishedAt: null,
        parentPayload,
        ...(resetPlan
          ? {
              planVersion: null,
              planHash: null,
              interpretation: Prisma.DbNull,
            }
          : {}),
      },
    });
  }

  /** Finish normally only from the current running attempt. */
  async finish(
    params: FinishHarnessDomainRunParams,
  ): Promise<HarnessDomainRunFinishResult> {
    const finished = await this.persistence.client.harnessDomainRun.updateMany({
      where: {
        requestId: params.requestId,
        rootJobId: params.rootJobId,
        attempt: params.attempt,
        status: 'running',
      },
      data: { status: params.status, finishedAt: new Date() },
    });

    if (finished.count === 1) return 'finished';
    return this.inspectFinish(params);
  }

  /** Correct only this attempt's completed state after terminal streaming throws. */
  async correctStreamingFailure(
    params: CorrectHarnessStreamingFailureParams,
  ): Promise<HarnessDomainRunFinishResult> {
    const corrected = await this.persistence.client.harnessDomainRun.updateMany(
      {
        where: {
          requestId: params.requestId,
          rootJobId: params.rootJobId,
          attempt: params.attempt,
          status: 'completed',
        },
        data: { status: 'failed', finishedAt: new Date() },
      },
    );

    if (corrected.count === 1) return 'finished';
    return this.inspectFinish({ ...params, status: 'failed' });
  }

  private async inspectFinish(
    params: FinishHarnessDomainRunParams,
  ): Promise<HarnessDomainRunFinishResult> {
    const run = await this.findRun(params.requestId);
    if (!run) return 'not-found';
    if (run.rootJobId !== params.rootJobId) return 'unowned';
    if (run.attempt > params.attempt) return 'superseded';
    if (
      run.attempt === params.attempt &&
      run.status !== 'running' &&
      run.status === params.status
    )
      return 'already-terminal';
    return 'unfinalized';
  }

  /** Read one complete durable run for checkpoint and parent coordination. */
  async findRun(requestId: string): Promise<HarnessDomainRun | null> {
    return this.persistence.client.harnessDomainRun.findUnique({
      where: { requestId },
    });
  }
}
