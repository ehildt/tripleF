import { Injectable } from '@nestjs/common';

import {
  type DeadLetterJob,
  Prisma,
} from '../../../generated/prisma/client.js';

import { DeadLetterPrismaService } from './dead-letter-prisma.service.js';
import type {
  HardDeleteDeadLetterJobsResult,
  MoveRetentionStatusResult,
} from './dead-letter-retention.repository.types.js';

/** Retention-stage selection, guarded transitions, and permanent DLQ erasure. */
@Injectable()
export class DeadLetterRetentionRepository {
  constructor(private readonly prismaService: DeadLetterPrismaService) {}

  async findEligible(
    status: string,
    retainAmount: number,
    olderThanMs: number,
  ): Promise<DeadLetterJob[]> {
    const cutoff = new Date(Date.now() - olderThanMs);

    return this.prismaService.client.deadLetterJob.findMany({
      where: {
        status: status as Prisma.DeadLetterJobWhereInput['status'],
        createdAt: { lt: cutoff },
      },
      orderBy: { createdAt: 'desc' },
      skip: retainAmount,
    });
  }

  async moveStatus(
    ids: string[],
    newStatus: string,
    expectedStatus: string,
  ): Promise<MoveRetentionStatusResult> {
    if (!ids.length) return { moved: 0 };

    const result = await this.prismaService.client.deadLetterJob.updateMany({
      where: {
        id: { in: ids },
        status: expectedStatus as Prisma.DeadLetterJobWhereInput['status'],
        ...(expectedStatus === 'Failed' ? { reinstateClaimedAt: null } : {}),
      },
      data: {
        status: newStatus as Prisma.DeadLetterJobUpdateInput['status'],
        updatedAt: new Date(),
      },
    });

    return { moved: result.count };
  }

  async hardDeleteMany(ids: string[]): Promise<HardDeleteDeadLetterJobsResult> {
    if (!ids.length) return { count: 0, deletedIds: [] };

    return this.prismaService.transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "dead_letter_job"
        WHERE "id" IN (${Prisma.join(ids)}) AND "status" = 'Removed'
        FOR UPDATE
      `;
      const deletedIds = locked.map((record) => record.id);
      if (deletedIds.length === 0) return { count: 0, deletedIds };
      const deleted = await transaction.deadLetterJob.deleteMany({
        where: { id: { in: deletedIds }, status: 'Removed' },
      });
      if (deleted.count !== deletedIds.length)
        throw new Error('DLQ retention settlement changed during deletion');
      return { count: deleted.count, deletedIds };
    });
  }
}
