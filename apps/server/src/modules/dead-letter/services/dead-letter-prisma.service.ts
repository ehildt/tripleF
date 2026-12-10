import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../../../generated/prisma/client.js';
import type { DatabaseConfig } from '../../database/configs/database-config.adapter.js';
import { DATABASE_CONFIG } from '../../database/constants/database.constants.js';

import type { DeadLetterTransactionOperation } from './dead-letter-prisma.service.types.js';

/** Owns the dead-letter Prisma client and interactive transaction boundary. */
@Injectable()
export class DeadLetterPrismaService implements OnModuleInit, OnModuleDestroy {
  private _prisma: PrismaClient | null = null;

  constructor(
    @Inject(DATABASE_CONFIG)
    private readonly config: DatabaseConfig,
  ) {}

  /** Initialized client shared by dead-letter persistence owners. */
  get client(): PrismaClient {
    if (!this._prisma)
      throw new Error('DeadLetterPrismaService has not been initialized');
    return this._prisma;
  }

  async onModuleInit(): Promise<void> {
    const adapter = new PrismaPg({ connectionString: this.config.url });
    this._prisma = new PrismaClient({ adapter });
  }

  async onModuleDestroy(): Promise<void> {
    await this._prisma?.$disconnect();
    this._prisma = null;
  }

  /** Execute all supplied DLQ operations in one interactive transaction. */
  async transaction<Result>(
    operation: DeadLetterTransactionOperation<Result>,
  ): Promise<Result> {
    return this.client.$transaction(operation);
  }

  /** Verify that the DLQ database connection can execute a query. */
  async ping(): Promise<void> {
    await this.client.$queryRaw`SELECT 1`;
  }
}
