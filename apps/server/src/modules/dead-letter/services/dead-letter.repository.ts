import { Injectable } from '@nestjs/common';

import {
  type DeadLetterJob,
  Prisma,
} from '../../../generated/prisma/client.js';

import type {
  FindAllOptions,
  FindAllResult,
} from './dead-letter.repository.types.js';
import { DeadLetterPrismaService } from './dead-letter-prisma.service.js';

/** General-purpose DLQ administration queries and single-record mutations. */
@Injectable()
export class DeadLetterRepository {
  constructor(private readonly prismaService: DeadLetterPrismaService) {}

  async findAll(options: FindAllOptions): Promise<FindAllResult> {
    const client = this.prismaService.client;
    const where: Prisma.DeadLetterJobWhereInput = {};

    if (options.status)
      where.status = options.status as Prisma.DeadLetterJobWhereInput['status'];

    if (options.queueName)
      where.queueName = { contains: options.queueName, mode: 'insensitive' };

    if (options.nextRetryAtBefore)
      where.nextRetryAt = { lte: options.nextRetryAtBefore };

    if (options.nextRetryAtAfter) {
      if (where.nextRetryAt && typeof where.nextRetryAt === 'object')
        Object.assign(where.nextRetryAt, { gte: options.nextRetryAtAfter });
      else where.nextRetryAt = { gte: options.nextRetryAtAfter };
    }

    if (options.jobName)
      where.jobName = { contains: options.jobName, mode: 'insensitive' };

    if (options.search) {
      const searchTerm = `%${options.search}%`;
      where.OR = [
        { jobName: { contains: options.search, mode: 'insensitive' } },
        { queueName: { contains: options.search, mode: 'insensitive' } },
        { failedReason: { contains: options.search, mode: 'insensitive' } },
      ];

      const jsonRows = await client.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT "id" FROM "dead_letter_job" WHERE "payload"::text ILIKE ${searchTerm}`,
      );

      if (jsonRows.length > 0)
        where.OR.push({ id: { in: jsonRows.map((row) => row.id) } });
    }

    const [rows, total] = await Promise.all([
      client.deadLetterJob.findMany({
        where,
        take: options.limit ?? 50,
        skip: options.offset ?? 0,
      }),
      client.deadLetterJob.count({ where }),
    ]);

    return {
      data: rows,
      total,
      limit: options.limit ?? 50,
      offset: options.offset ?? 0,
    };
  }

  async findById(id: string): Promise<DeadLetterJob | null> {
    return this.prismaService.client.deadLetterJob.findUnique({
      where: { id },
    });
  }

  async findByQueueJob(
    queueName: string,
    jobId: string,
  ): Promise<DeadLetterJob | null> {
    return this.prismaService.client.deadLetterJob.findUnique({
      where: { queueName_jobId: { queueName, jobId } },
    });
  }

  async create(data: Prisma.DeadLetterJobCreateInput): Promise<DeadLetterJob> {
    return this.prismaService.client.deadLetterJob.create({ data });
  }

  async update(
    id: string,
    data: Prisma.DeadLetterJobUpdateInput,
  ): Promise<DeadLetterJob> {
    return this.prismaService.client.deadLetterJob.update({
      where: { id },
      data,
    });
  }

  async remove(id: string): Promise<DeadLetterJob> {
    return this.update(id, { status: 'Removed' });
  }
}
