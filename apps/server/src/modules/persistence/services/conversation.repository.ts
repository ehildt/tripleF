import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import {
  type HarnessConversation,
  Prisma,
  PrismaClient,
} from '../../../generated/prisma/client.js';
import type { DatabaseConfig } from '../../database/configs/database-config.adapter.js';
import { DATABASE_CONFIG } from '../../database/constants/database.constants.js';

import { pruneConversationRequest } from './helpers/prune-conversation-request.helper.js';
import type { ConversationPairPrune } from './conversation.service.types.js';

/** One row of `findLatestBySession`: the latest turn per conversation. The
 * `content` JSONB column arrives as a parsed object through the pg driver. */
interface LatestConversationRow {
  conversationId: string;
  title: string | null;
  content: unknown;
  updatedAt: Date;
}

@Injectable()
export class ConversationRepository implements OnModuleInit, OnModuleDestroy {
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

  async findById(sessionId: string, conversationId: string, requestId: string) {
    return this.prisma.harnessConversation.findUnique({
      where: {
        sessionId_conversationId_requestId: {
          sessionId,
          conversationId,
          requestId,
        },
      },
    });
  }

  async findManyByConversation(
    sessionId: string,
    conversationId: string,
  ): Promise<HarnessConversation[]> {
    return this.prisma.harnessConversation.findMany({
      where: { sessionId, conversationId },
      orderBy: [
        { updatedAt: 'asc' },
        { createdAt: 'asc' },
        { requestId: 'asc' },
      ],
    });
  }

  /**
   * Latest turn per conversation for a session. Postgres `DISTINCT ON` keeps
   * this at exactly one row per conversation: the previous implementation
   * fetched every turn with its full JSON content (N conversations × M turns)
   * and deduped in JS, which moved all those blobs DB→server for nothing.
   * (Prisma's `distinct` option is avoided — its interaction with a secondary
   * `orderBy` is documented-unreliable.)
   */
  async findLatestBySession(
    sessionId: string,
  ): Promise<LatestConversationRow[]> {
    return this.prisma.$queryRaw<LatestConversationRow[]>`
      SELECT DISTINCT ON ("conversationId") "conversationId", "title", "content", "updatedAt"
      FROM "harness_conversation"
      WHERE "sessionId" = ${sessionId}
      ORDER BY "conversationId" ASC, "updatedAt" DESC, "createdAt" DESC, "requestId" DESC
    `;
  }

  async create(data: Prisma.HarnessConversationCreateInput) {
    return this.prisma.harnessConversation.create({ data });
  }

  async update(
    sessionId: string,
    conversationId: string,
    requestId: string,
    data: Prisma.HarnessConversationUpdateInput,
  ) {
    return this.prisma.harnessConversation.update({
      where: {
        sessionId_conversationId_requestId: {
          sessionId,
          conversationId,
          requestId,
        },
      },
      data,
    });
  }

  async upsert(
    sessionId: string,
    conversationId: string,
    requestId: string,
    data: Omit<
      Prisma.HarnessConversationCreateInput,
      'sessionId' | 'conversationId' | 'requestId'
    >,
  ) {
    return this.prisma.harnessConversation.upsert({
      where: {
        sessionId_conversationId_requestId: {
          sessionId,
          conversationId,
          requestId,
        },
      },
      create: {
        sessionId,
        conversationId,
        requestId,
        ...data,
      },
      update: data,
    });
  }

  async deleteByConversation(sessionId: string, conversationId: string) {
    return this.prisma.harnessConversation.deleteMany({
      where: { sessionId, conversationId },
    });
  }

  async deleteById(
    sessionId: string,
    conversationId: string,
    requestId: string,
  ): Promise<HarnessConversation> {
    return this.prisma.harnessConversation.delete({
      where: {
        sessionId_conversationId_requestId: {
          sessionId,
          conversationId,
          requestId,
        },
      },
    });
  }

  async prunePair(prune: ConversationPairPrune): Promise<HarnessConversation> {
    const {
      sessionId,
      conversationId,
      requestId,
      latestRequestId,
      exchangeIds,
      title,
      content,
    } = prune;
    return this.prisma.$transaction(async (transaction) => {
      const turns = await transaction.harnessConversation.findMany({
        where: { sessionId, conversationId },
      });

      for (const turn of turns) {
        if (requestId !== undefined && turn.requestId === requestId) continue;
        await transaction.harnessConversation.update({
          where: {
            sessionId_conversationId_requestId: {
              sessionId,
              conversationId,
              requestId: turn.requestId,
            },
          },
          data: {
            content: pruneConversationRequest(
              turn.content as Record<string, unknown>,
              requestId,
              exchangeIds,
            ) as Prisma.InputJsonValue,
            // Historical snapshots retain their recency. Only the upserted
            // current snapshot becomes the latest restorable state.
            updatedAt: turn.updatedAt,
          },
        });
      }

      if (requestId !== undefined) {
        await transaction.harnessConversation.deleteMany({
          where: { sessionId, conversationId, requestId },
        });
      }
      const currentContent = pruneConversationRequest(
        content,
        requestId,
        exchangeIds,
      );
      return transaction.harnessConversation.upsert({
        where: {
          sessionId_conversationId_requestId: {
            sessionId,
            conversationId,
            requestId: latestRequestId,
          },
        },
        create: {
          sessionId,
          conversationId,
          requestId: latestRequestId,
          title,
          content: currentContent as Prisma.InputJsonValue,
        },
        update: {
          title,
          content: currentContent as Prisma.InputJsonValue,
        },
      });
    });
  }

  async ping() {
    await this.prisma.$queryRaw`SELECT 1`;
  }
}
