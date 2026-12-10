import { Injectable } from '@nestjs/common';

import {
  type DeadLetterJob,
  Prisma,
} from '../../../../generated/prisma/client.js';
import { DeadLetterPrismaService } from '../dead-letter-prisma.service.js';

import type {
  ClaimedFailureRecord,
  CompletedFailureEntry,
  DeadLetterFailureIdentity,
  RecordedFailureEntry,
} from './dead-letter-failure.repository.types.js';

/** Terminal-failure history and generation-fenced DLQ settlement. */
@Injectable()
export class DeadLetterFailureRepository {
  constructor(private readonly prismaService: DeadLetterPrismaService) {}

  /**
   * Upsert keyed by the technical job identity (queueName + jobId). Repeated
   * failures of the same logical job accumulate into failureHistory and bump
   * the attempt counters (reinstate refreshes jobId, keeping one record per
   * logical job across cycles).
   */
  async upsertByQueueJob(
    input: DeadLetterFailureIdentity,
    data: Partial<Prisma.DeadLetterJobCreateInput>,
    transaction?: Prisma.TransactionClient,
  ): Promise<DeadLetterJob> {
    const client = transaction ?? this.prismaService.client;
    const existing = await client.deadLetterJob.findUnique({
      where: {
        queueName_jobId: { queueName: input.queueName, jobId: input.jobId },
      },
    });

    if (!existing) {
      return client.deadLetterJob.create({
        data: {
          queueName: input.queueName,
          jobId: input.jobId,
          jobName: input.jobName,
          payload: (data.payload ?? {}) as Prisma.InputJsonValue,
          status:
            (data.status satisfies Prisma.DeadLetterJobCreateInput['status']) ??
            'Failed',
          ...data,
        } satisfies Prisma.DeadLetterJobCreateInput,
      });
    }

    const failureEntry = {
      failedAt: new Date().toISOString(),
      failedReason: data.failedReason ?? existing.failedReason,
      attemptsMade: (existing.attemptsMade ?? 0) + 1,
    };

    const failureHistory = [
      ...((existing.failureHistory as Array<Record<string, unknown>> | null) ??
        []),
      failureEntry,
    ];

    return client.deadLetterJob.update({
      where: { id: existing.id },
      data: {
        ...data,
        totalAttempts: (existing.totalAttempts ?? 0) + 1,
        failureHistory: failureHistory as Prisma.InputJsonValue,
        updatedAt: new Date(),
      },
    });
  }

  /** Clear only the observed job/lease generation and an older failure. */
  async clearCompletedFailure(
    entry: CompletedFailureEntry,
    completedAt: Date,
  ): Promise<DeadLetterJob | null> {
    const cleared =
      await this.prismaService.client.deadLetterJob.updateManyAndReturn({
        where: {
          id: entry.id,
          queueName: entry.queueName,
          jobId: entry.jobId,
          status: entry.status,
          reinstateClaimedAt: entry.reinstateClaimedAt,
          reinstateClaimToken: entry.reinstateClaimToken,
          OR: [
            { status: { not: 'Failed' } },
            { failedAt: null },
            { failedAt: { lt: completedAt } },
          ],
        },
        data: {
          status: 'Cleared',
          failedReason: null,
          reinstateClaimedAt: null,
          reinstateClaimToken: null,
          reinstateQueuedAt: null,
          reinstatePreviousStatus: null,
          reinstatePreviousJobId: null,
          reinstatePreviousRootJobId: null,
          updatedAt: new Date(),
        },
      });
    return cleared[0] ?? null;
  }

  /** Record and settle a retained failure only for the owned recovery token. */
  async recordClaimedFailure(
    record: ClaimedFailureRecord,
    recoveryToken: string,
    data: Partial<Prisma.DeadLetterJobCreateInput>,
  ): Promise<DeadLetterJob | null> {
    const failureHistory = [
      ...((record.failureHistory as Array<Record<string, unknown>> | null) ??
        []),
      {
        failedAt: new Date().toISOString(),
        failedReason: data.failedReason,
        attemptsMade: (record.attemptsMade ?? 0) + 1,
      },
    ];
    const settled =
      await this.prismaService.client.deadLetterJob.updateManyAndReturn({
        where: {
          id: record.id,
          jobId: record.jobId,
          status: record.status,
          reinstateClaimToken: recoveryToken,
        },
        data: {
          ...data,
          totalAttempts: (record.totalAttempts ?? 0) + 1,
          failureHistory: failureHistory as Prisma.InputJsonValue,
          reinstateClaimedAt: null,
          reinstateClaimToken: null,
          reinstateQueuedAt: null,
          reinstatePreviousStatus: null,
          reinstatePreviousJobId: null,
          reinstatePreviousRootJobId: null,
          updatedAt: new Date(),
        },
      });
    return settled[0] ?? null;
  }

  /** Settle a recorded application failure without changing its Failed state. */
  async settleRecordedFailure(
    entry: RecordedFailureEntry,
  ): Promise<DeadLetterJob | null> {
    const settled =
      await this.prismaService.client.deadLetterJob.updateManyAndReturn({
        where: {
          id: entry.id,
          queueName: entry.queueName,
          jobId: entry.jobId,
          status: 'Failed',
          reinstateClaimedAt: entry.reinstateClaimedAt,
          reinstateClaimToken: entry.reinstateClaimToken,
        },
        data: {
          reinstateClaimedAt: null,
          reinstateClaimToken: null,
          reinstateQueuedAt: null,
          reinstatePreviousStatus: null,
          reinstatePreviousJobId: null,
          reinstatePreviousRootJobId: null,
          updatedAt: new Date(),
        },
      });
    return settled[0] ?? null;
  }
}
