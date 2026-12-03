import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import { Prisma, PrismaClient } from '../../../generated/prisma/client.js';
import type { DatabaseConfig } from '../../database/configs/database-config.adapter.js';
import { DATABASE_CONFIG } from '../../database/constants/database.constants.js';

@Injectable()
export class PlaylistRepository implements OnModuleInit, OnModuleDestroy {
  private _prisma: PrismaClient | null = null;

  constructor(
    @Inject(DATABASE_CONFIG)
    private readonly _config: DatabaseConfig,
  ) {}

  get prisma() {
    return this._prisma as PrismaClient;
  }

  async onModuleInit() {
    const adapter = new PrismaPg({
      connectionString: this._config.url,
    });
    this._prisma = new PrismaClient({ adapter });
  }

  async onModuleDestroy() {
    await this._prisma?.$disconnect();
    this._prisma = null;
  }

  async findManyBySession(sessionId: string) {
    return this.prisma.harnessPlaylist.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findById(sessionId: string, name: string) {
    return this.prisma.harnessPlaylist.findUnique({
      where: {
        sessionId_name: {
          sessionId,
          name,
        },
      },
    });
  }

  async upsert(sessionId: string, name: string, videos: Prisma.InputJsonValue) {
    return this.prisma.harnessPlaylist.upsert({
      where: {
        sessionId_name: {
          sessionId,
          name,
        },
      },
      create: { sessionId, name, videos },
      update: { videos },
    });
  }

  async delete(sessionId: string, name: string) {
    return this.prisma.harnessPlaylist.delete({
      where: {
        sessionId_name: {
          sessionId,
          name,
        },
      },
    });
  }
}
