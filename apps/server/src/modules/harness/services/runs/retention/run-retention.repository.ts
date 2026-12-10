import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client.js';
import { getHarnessDlqCorrelation } from '../../../../dead-letter/helpers/get-harness-dlq-correlation.helper.js';
import { HARNESS_QUEUE } from '../../../../queue/constants/queue.constants.js';
import { HARNESS_RUN_RETENTION_MS } from '../harness-run.constant.js';
import { RunPrismaService } from '../persistence/run-prisma.service.js';

import type {
  HarnessRunRetentionRecord,
  HarnessRunRetentionResult,
} from './run-retention.repository.types.js';

type LockedRetentionRun = { requestId: string; status: string };
type RetainedDlqCorrelation = {
  requestId: string | null;
  jobName: string;
  jobId: string;
  payload: unknown;
};

/** Owns explicit retention of terminal runs and their cascading run scope. */
@Injectable()
export class RunRetentionRepository {
  constructor(private readonly persistence: RunPrismaService) {}

  /** Expire successful/cancelled runs unless a reinstatement lease still owns them. */
  async deleteExpiredFinished(now: Date = new Date()): Promise<number> {
    return this.persistence.transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<LockedRetentionRun[]>`
        SELECT "requestId", "status"
        FROM "harness_domain_run"
        WHERE "status" IN ('completed', 'cancelled')
          AND "finishedAt" < ${new Date(now.getTime() - HARNESS_RUN_RETENTION_MS)}
        FOR UPDATE
      `;

      if (locked.length === 0) return 0;

      const claims = await transaction.deadLetterJob.findMany({
        select: { requestId: true, jobName: true, jobId: true, payload: true },
        where: {
          queueName: HARNESS_QUEUE,
          status: 'Active',
          reinstateClaimedAt: { not: null },
        },
      });

      const protectedIds = this.collectProtectedIds(claims);
      const deletable = locked
        .map((run) => run.requestId)
        .filter((requestId) => !protectedIds.has(requestId));

      if (deletable.length === 0) return 0;

      const deleted = await transaction.harnessDomainRun.deleteMany({
        where: { requestId: { in: deletable } },
      });

      return deleted.count;
    });
  }

  /** Erase selected DLQ rows and release only wholly unprotected request scopes. */
  async deleteRemoved(
    records: HarnessRunRetentionRecord[],
  ): Promise<HarnessRunRetentionResult> {
    if (records.length === 0)
      return { deleted: 0, deletedIds: [], releasedRequestIds: [] };

    return this.persistence.transaction(async (transaction) => {
      const candidates = [
        ...new Set(records.map((record) => record.requestId)),
      ];

      // All retention and reinstatement paths lock runs before DLQ state.
      const lockedRuns = await this.lockRuns(transaction, candidates);
      const lockedDlq = await transaction.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "dead_letter_job"
        WHERE "id" IN (${Prisma.join(records.map((record) => record.id))})
          AND "status" = 'Removed'
        FOR UPDATE
      `;

      const deletedIds = lockedDlq.map((record) => record.id);
      const deleted =
        deletedIds.length > 0
          ? await transaction.deadLetterJob.deleteMany({
              where: { id: { in: deletedIds }, status: 'Removed' },
            })
          : { count: 0 };

      if (deleted.count !== deletedIds.length)
        throw new Error('Harness DLQ retention settlement changed');

      const releasedRequestIds = await this.releaseLockedFailures(
        transaction,
        candidates,
        lockedRuns,
      );
      return {
        deleted: deleted.count,
        deletedIds,
        releasedRequestIds,
      };
    });
  }

  private async lockRuns(
    transaction: Prisma.TransactionClient,
    requestIds: readonly string[],
  ): Promise<LockedRetentionRun[]> {
    if (requestIds.length === 0) return [];
    return transaction.$queryRaw<LockedRetentionRun[]>`
      SELECT "requestId", "status"
      FROM "harness_domain_run"
      WHERE "requestId" IN (${Prisma.join(requestIds)})
      FOR UPDATE
    `;
  }

  private collectProtectedIds(records: RetainedDlqCorrelation[]): Set<string> {
    return new Set(
      records.map(
        (record) =>
          record.requestId ??
          getHarnessDlqCorrelation({
            payload: record.payload,
            jobId: record.jobId,
          })?.requestId ??
          record.jobName,
      ),
    );
  }

  private async releaseLockedFailures(
    transaction: Prisma.TransactionClient,
    candidates: string[],
    lockedRuns: LockedRetentionRun[],
  ): Promise<string[]> {
    if (candidates.length === 0) return [];

    const retained = await transaction.deadLetterJob.findMany({
      where: {
        queueName: HARNESS_QUEUE,
        OR: [
          { requestId: { in: candidates } },
          { jobName: { in: candidates } },
          ...candidates.flatMap((requestId) => [
            { payload: { path: ['requestId'], equals: requestId } },
            { payload: { path: ['filters', 'requestId'], equals: requestId } },
          ]),
        ],
      },
      select: { requestId: true, jobName: true, jobId: true, payload: true },
    });
    const protectedIds = this.collectProtectedIds(retained);
    const runById = new Map(
      lockedRuns.map((run) => [run.requestId, run.status] as const),
    );
    for (const run of lockedRuns) {
      if (run.status !== 'failed') protectedIds.add(run.requestId);
    }

    const failedToDelete = candidates.filter(
      (requestId) =>
        !protectedIds.has(requestId) && runById.get(requestId) === 'failed',
    );
    if (failedToDelete.length > 0) {
      const deleted = await transaction.harnessDomainRun.deleteMany({
        where: { requestId: { in: failedToDelete }, status: 'failed' },
      });
      if (deleted.count !== failedToDelete.length)
        throw new Error('Harness run retention deletion was ambiguous');
    }

    return candidates.filter(
      (requestId) =>
        !protectedIds.has(requestId) &&
        (!runById.has(requestId) || runById.get(requestId) === 'failed'),
    );
  }
}
