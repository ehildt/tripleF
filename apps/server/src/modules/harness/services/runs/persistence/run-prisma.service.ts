import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../../../../../generated/prisma/client.js';
import type { DatabaseConfig } from '../../../../database/configs/database-config.adapter.js';
import { DATABASE_CONFIG } from '../../../../database/constants/database.constants.js';

import type { RunTransactionOperation } from './run-prisma.service.types.js';

/** Owns the durable-run Prisma client and interactive transaction boundary. */
@Injectable()
export class RunPrismaService implements OnModuleInit, OnModuleDestroy {
  private _prisma: PrismaClient | null = null;

  constructor(
    @Inject(DATABASE_CONFIG)
    private readonly config: DatabaseConfig,
  ) {}

  /** Initialized client shared by run persistence owners. */
  get client(): PrismaClient {
    if (!this._prisma)
      throw new Error('RunPrismaService has not been initialized');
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

  /** Execute all supplied run operations in one interactive transaction. */
  async transaction<Result>(
    operation: RunTransactionOperation<Result>,
  ): Promise<Result> {
    return this.client.$transaction(operation);
  }
}
