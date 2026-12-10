import { Injectable } from '@nestjs/common';

import {
  type HarnessDomainRun,
  Prisma,
} from '../../../../../generated/prisma/client.js';
import { DomainUnitCancellationRepository } from '../cancellation/domain-unit-cancellation.repository.js';
import { HARNESS_DOMAIN_PLAN_VERSION } from '../harness-run.constant.js';
import { createHarnessParentInputHash } from '../helpers/create-harness-parent-input-hash.helper.js';
import { RunPrismaService } from '../persistence/run-prisma.service.js';
import { DomainPlanRepository } from '../plan/domain-plan.repository.js';
import { HarnessInterpretationCheckpointSchema } from '../plan/harness-run-checkpoint.schema.js';

import type { StartHarnessDomainRunParams } from './run-acquisition.repository.types.js';

/** Owns durable root acquisition, retry, and checkpoint-reset coordination. */
@Injectable()
export class RunAcquisitionRepository {
  constructor(
    private readonly persistence: RunPrismaService,
    private readonly plans: DomainPlanRepository,
    private readonly unitCancellation: DomainUnitCancellationRepository,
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

      return this.resumeCurrentRoot(transaction, run, params, now);
    });
  }

  /** Validate and resume one unchanged root generation under its run lock. */
  private async resumeCurrentRoot(
    transaction: Prisma.TransactionClient,
    run: HarnessDomainRun,
    params: StartHarnessDomainRunParams,
    now: Date,
  ): Promise<HarnessDomainRun> {
    const parentPayload = JSON.parse(
      JSON.stringify(params.parentPayload),
    ) as Prisma.InputJsonValue;
    const hasParentPayload =
      run.parentPayload !== null && run.parentPayload !== undefined;
    if (
      hasParentPayload &&
      createHarnessParentInputHash(run.parentPayload) !== params.inputHash
    )
      throw new Error(
        `Harness domain run input mismatch for request ${params.requestId}`,
      );

    if (this.isCancellationReplay(run, params)) return run;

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
  }

  /** Preserve a valid unchanged DLQ plan or clear unusable topology atomically. */
  private async resumeFailedWithFreshRoot(
    transaction: Prisma.TransactionClient,
    run: HarnessDomainRun,
    params: StartHarnessDomainRunParams,
    now: Date,
  ): Promise<HarnessDomainRun> {
    const parentPayload = JSON.parse(
      JSON.stringify(params.parentPayload),
    ) as Prisma.InputJsonValue;

    if (run.cancelRequestedAt) {
      const cancelled = await transaction.harnessDomainRun.update({
        where: { requestId: params.requestId },
        data: {
          rootJobId: params.rootJobId,
          attempt: 1,
          status: 'cancelled',
          startedAt: now,
          finishedAt: now,
          parentPayload,
        },
      });
      await this.unitCancellation.cancelUnfinished(
        transaction,
        params.requestId,
      );
      return cancelled;
    }

    const checkpoint =
      run.interpretation === null
        ? null
        : HarnessInterpretationCheckpointSchema.safeParse(run.interpretation);

    const hasStoredPlan =
      run.planVersion !== null ||
      run.planHash !== null ||
      run.interpretation !== null;

    const canReusePlan =
      checkpoint?.success === true &&
      checkpoint.data.inputHash === params.inputHash &&
      run.planVersion === HARNESS_DOMAIN_PLAN_VERSION &&
      run.planHash !== null;

    const resetPlan = hasStoredPlan && !canReusePlan;

    if (resetPlan) await this.plans.reset(transaction, params.requestId);
    else if (canReusePlan)
      await this.plans.resetUnfinished(transaction, {
        requestId: params.requestId,
        rootJobId: params.rootJobId,
      });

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

  /** A cancellation-only requeue uses the durable attempt, not a reset queue counter. */
  private isCancellationReplay(
    run: HarnessDomainRun,
    params: StartHarnessDomainRunParams,
  ): boolean {
    return (
      Boolean(run.cancelRequestedAt) &&
      run.status === 'running' &&
      run.rootJobId === params.rootJobId
    );
  }
}
