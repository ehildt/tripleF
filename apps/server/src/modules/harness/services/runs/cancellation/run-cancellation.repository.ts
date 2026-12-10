import { Injectable } from '@nestjs/common';

import type { HarnessDomainRun } from '../../../../../generated/prisma/client.js';
import { HARNESS_QUEUE } from '../../../../queue/constants/queue.constants.js';
import { HARNESS_CANCELLATION_RECOVERY_BATCH_SIZE } from '../harness-run.constant.js';
import { RunPrismaService } from '../persistence/run-prisma.service.js';

import { DomainUnitCancellationRepository } from './domain-unit-cancellation.repository.js';

/** Records durable user-cancellation intent before any queue side effects. */
@Injectable()
export class RunCancellationRepository {
  constructor(
    private readonly persistence: RunPrismaService,
    private readonly unitCancellation: DomainUnitCancellationRepository,
  ) {}

  /** Mark primary execution or completed-root reactive work as cancellation-requested. */
  async request(requestId: string, reason: string): Promise<boolean> {
    return this.persistence.transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<HarnessDomainRun[]>`
        SELECT * FROM "harness_domain_run"
        WHERE "requestId" = ${requestId}
        FOR UPDATE
      `;

      const run = locked[0];
      if (!run) return false;

      const activeReplacement =
        run.status === 'failed'
          ? await transaction.deadLetterJob.findFirst({
              where: {
                queueName: HARNESS_QUEUE,
                requestId,
                status: 'Active',
                reinstateClaimedAt: { not: null },
              },
              select: { id: true },
            })
          : null;

      if (
        run.status !== 'running' &&
        run.status !== 'completed' &&
        !(run.status === 'failed' && activeReplacement)
      )
        return false;

      const updated = await transaction.harnessDomainRun.updateMany({
        where: { requestId, status: run.status },
        data: {
          cancelRequestedAt: new Date(),
          cancelReason: reason.slice(0, 2000),
        },
      });

      return updated.count === 1;
    });
  }

  /** Finish failed/completed cancellation after queue reconciliation. */
  async finalizeTerminal(
    requestId: string,
    settleReplacement = false,
  ): Promise<boolean> {
    return this.persistence.transaction(async (transaction) => {
      const updated = await transaction.harnessDomainRun.updateMany({
        where: {
          requestId,
          status: { in: ['failed', 'completed'] },
          cancelRequestedAt: { not: null },
        },
        data: { status: 'cancelled', finishedAt: new Date() },
      });

      if (updated.count !== 1) return false;

      await this.unitCancellation.cancelUnfinished(transaction, requestId);

      if (settleReplacement)
        await transaction.deadLetterJob.updateMany({
          where: {
            queueName: HARNESS_QUEUE,
            requestId,
            status: 'Active',
            reinstateClaimedAt: { not: null },
          },
          data: {
            status: 'Cleared',
            failedAt: null,
            failedReason: null,
            nextRetryAt: null,
            reinstateClaimedAt: null,
            reinstateClaimToken: null,
            reinstateQueuedAt: null,
            reinstatePreviousStatus: null,
            reinstatePreviousJobId: null,
            reinstatePreviousRootJobId: null,
          },
        });

      return true;
    });
  }

  /** Find running roots or completed reactive scopes needing cancellation recovery. */
  async findRequested(cursor?: string): Promise<HarnessDomainRun[]> {
    return this.persistence.client.harnessDomainRun.findMany({
      where: {
        status: { in: ['running', 'completed', 'failed'] },
        cancelRequestedAt: { not: null },
        ...(cursor ? { requestId: { gt: cursor } } : {}),
      },
      orderBy: { requestId: 'asc' },
      take: HARNESS_CANCELLATION_RECOVERY_BATCH_SIZE,
    });
  }
}
