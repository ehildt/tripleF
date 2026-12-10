import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client.js';
import { DeadLetterPrismaService } from '../dead-letter-prisma.service.js';

import type {
  FindReinstatableOptions,
  ReinstatementClaimRecord,
  ReinstatementCorrelation,
  ReinstatementRecord,
} from './reinstatement.repository.types.js';

/** Parent selection and generation-fenced reinstatement claim persistence. */
@Injectable()
export class ReinstatementRepository {
  constructor(private readonly prismaService: DeadLetterPrismaService) {}

  /** Exclude internal command payloads before applying the bounded retry limit. */
  async findReinstatable(
    options: FindReinstatableOptions,
  ): Promise<ReinstatementRecord[]> {
    return this.prismaService.client.deadLetterJob.findMany({
      where: {
        status: 'Failed',
        nextRetryAt: { lte: options.nextRetryAtBefore },
        reinstateClaimedAt: null,
        ...(options.excludedKinds.length > 0
          ? {
              NOT: {
                queueName: options.queueName,
                OR: options.excludedKinds.map((kind) => ({
                  payload: { path: ['kind'], equals: kind },
                })),
              },
            }
          : {}),
      },
      orderBy: [{ nextRetryAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      take: options.limit,
    });
  }

  /** Atomically persist a leased deterministic replacement before insertion. */
  async claimForReinstatement(
    record: ReinstatementClaimRecord,
    replacementJobId: string,
    correlation?: ReinstatementCorrelation,
  ): Promise<boolean> {
    if (record.status !== 'Failed' && record.status !== 'Cleared') return false;

    return this.prismaService.transaction(async (transaction) => {
      const requestId = correlation?.requestId ?? record.requestId;

      if (requestId)
        await transaction.$queryRaw`
          SELECT "requestId" FROM "harness_domain_run"
          WHERE "requestId" = ${requestId}
          FOR UPDATE
        `;

      const claimed = await transaction.deadLetterJob.updateMany({
        where: {
          id: record.id,
          status: record.status,
          reinstateClaimedAt: null,
        },
        data: {
          status: 'Active',
          jobId: replacementJobId,
          requestId: correlation?.requestId,
          rootJobId: correlation?.rootJobId ?? record.rootJobId,
          reinstateClaimedAt: new Date(),
          reinstateClaimToken: replacementJobId,
          reinstateQueuedAt: null,
          reinstatePreviousStatus: record.status,
          reinstatePreviousJobId: record.jobId,
          reinstatePreviousRootJobId: record.rootJobId,
          updatedAt: new Date(),
        },
      });

      return claimed.count === 1;
    });
  }

  /** Roll back an uninserted replacement to its complete prior identity. */
  async releaseReinstatementClaim(
    record: ReinstatementClaimRecord,
    replacementJobId: string,
  ): Promise<void> {
    await this.prismaService.client.deadLetterJob.updateMany({
      where: {
        id: record.id,
        jobId: replacementJobId,
        status: 'Active',
        reinstateClaimedAt: { not: null },
        reinstateClaimToken: replacementJobId,
      },
      data: {
        status: record.status,
        jobId: record.jobId,
        requestId: record.requestId,
        rootJobId: record.rootJobId,
        reinstateClaimedAt: null,
        reinstateClaimToken: null,
        reinstateQueuedAt: null,
        reinstatePreviousStatus: null,
        reinstatePreviousJobId: null,
        reinstatePreviousRootJobId: null,
        updatedAt: new Date(),
      },
    });
  }

  /** Acquire an expired claim generation before any recovery side effect. */
  async renewExpiredClaim(
    record: ReinstatementClaimRecord,
    recoveryToken: string,
    olderThan: Date,
  ): Promise<boolean> {
    const renewed = await this.prismaService.client.deadLetterJob.updateMany({
      where: {
        id: record.id,
        jobId: record.jobId,
        status: record.status,
        reinstateClaimToken: record.reinstateClaimToken,
        reinstateClaimedAt: { not: null, lt: olderThan },
      },
      data: {
        reinstateClaimToken: recoveryToken,
        reinstateClaimedAt: new Date(),
        updatedAt: new Date(),
      },
    });

    return renewed.count === 1;
  }

  /** Record confirmed queue acceptance while retaining the terminal lease. */
  async markReinstatementQueued(
    id: string,
    replacementJobId: string,
    claimToken: string,
  ): Promise<boolean> {
    const marked = await this.prismaService.client.deadLetterJob.updateMany({
      where: {
        id,
        jobId: replacementJobId,
        status: { in: ['Active', 'Failed'] },
        reinstateClaimedAt: { not: null },
        reinstateClaimToken: claimToken,
      },
      data: { reinstateQueuedAt: new Date(), updatedAt: new Date() },
    });

    return marked.count === 1;
  }

  /** Confirm that a recovery generation still owns an Active claim. */
  async isClaimOwned(
    record: ReinstatementClaimRecord,
    claimToken: string,
  ): Promise<boolean> {
    const owned = await this.prismaService.client.deadLetterJob.findFirst({
      where: {
        id: record.id,
        jobId: record.jobId,
        status: 'Active',
        reinstateClaimToken: claimToken,
      },
      select: { id: true },
    });

    return owned !== null;
  }

  /** Find expired claims without making ordinary failed jobs eligible. */
  async findExpiredClaims(olderThan: Date): Promise<ReinstatementRecord[]> {
    return this.prismaService.client.deadLetterJob.findMany({
      where: {
        status: { in: ['Active', 'Failed'] },
        reinstateClaimedAt: { not: null, lt: olderThan },
      },
      orderBy: { reinstateClaimedAt: 'asc' },
    });
  }

  /** Settle only the still-owned expired claim generation. */
  async completeClaimRecovery(
    record: ReinstatementClaimRecord,
    recoveryToken: string,
    data: Prisma.DeadLetterJobUpdateManyMutationInput,
  ): Promise<ReinstatementRecord | null> {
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
