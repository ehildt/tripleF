import { isDeepStrictEqual } from 'node:util';

import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import {
  type HarnessDomainHandoff,
  type HarnessDomainOutbox,
  Prisma,
  PrismaClient,
} from '../../../../generated/prisma/client.js';
import type { DatabaseConfig } from '../../../database/configs/database-config.adapter.js';
import { DATABASE_CONFIG } from '../../../database/constants/database.constants.js';

import type {
  CommitHarnessDomainOutputParams,
  CommitHarnessDomainOutputResult,
  FindHarnessDomainHandoffParams,
  FindHarnessDomainProducerHandoffParams,
  MarkHarnessPublicationFailedParams,
  MarkHarnessPublicationPublishedParams,
} from './harness-publication.repository.types.js';
import { HarnessDomainOutputEnvelopeSchema } from './output-envelope.schema.js';

/** Owns atomic handoff/outbox commits and expiration-aware durable reads. */
@Injectable()
export class HarnessPublicationRepository
  implements OnModuleInit, OnModuleDestroy
{
  private _prisma: PrismaClient | null = null;

  constructor(
    @Inject(DATABASE_CONFIG)
    private readonly config: DatabaseConfig,
  ) {}

  private get prisma(): PrismaClient {
    if (!this._prisma)
      throw new Error('HarnessPublicationRepository has not been initialized');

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

  /** Commit concurrently or return the identical existing durable state. */
  async commit(
    params: CommitHarnessDomainOutputParams,
  ): Promise<CommitHarnessDomainOutputResult> {
    return this.prisma.$transaction(async (transaction) => {
      const { envelope } = params;
      const handoffInsert = await transaction.harnessDomainHandoff.createMany({
        data: {
          requestId: envelope.requestId,
          producerUnitId: envelope.unitId,
          producerDomain: envelope.domain,
          outputType: envelope.outputType,
          schemaVersion: envelope.schemaVersion,
          outputRef: envelope.outputRef,
          sessionId: params.sessionId ?? null,
          conversationId: params.conversationId ?? null,
          payload: params.payload,
          createdAt: new Date(envelope.createdAt),
          expiresAt: new Date(envelope.expiresAt),
        },
        skipDuplicates: true,
      });

      const handoff = await transaction.harnessDomainHandoff.findUnique({
        where: {
          requestId_producerUnitId_outputType_schemaVersion: {
            requestId: envelope.requestId,
            producerUnitId: envelope.unitId,
            outputType: envelope.outputType,
            schemaVersion: envelope.schemaVersion,
          },
        },
      });

      if (!handoff)
        throw new Error(
          `Harness domain handoff could not be committed for producer ${envelope.unitId}`,
        );

      this.assertMatchingHandoff(handoff, params);

      const outboxInsert = await transaction.harnessDomainOutbox.createMany({
        data: {
          eventId: envelope.eventId,
          requestId: envelope.requestId,
          rootJobId: params.rootJobId,
          handoffRef: envelope.outputRef,
          envelope: envelope as Prisma.InputJsonValue,
          createdAt: new Date(envelope.createdAt),
        },
        skipDuplicates: true,
      });

      const outbox = await transaction.harnessDomainOutbox.findUnique({
        where: { eventId: envelope.eventId },
      });

      if (!outbox)
        throw new Error(
          `Harness domain outbox could not be committed for event ${envelope.eventId}`,
        );

      this.assertMatchingOutbox(outbox, params);

      return {
        created: handoffInsert.count === 1 && outboxInsert.count === 1,
        handoff,
        outbox,
      };
    });
  }

  /** Read one handoff only when its request/reference match and it is unexpired. */
  async findHandoff(
    params: FindHarnessDomainHandoffParams,
  ): Promise<HarnessDomainHandoff | null> {
    return this.prisma.harnessDomainHandoff.findFirst({
      where: {
        requestId: params.requestId,
        outputRef: params.outputRef,
        expiresAt: { gt: params.now },
      },
    });
  }

  /** Read one exact-version producer output only while it is unexpired. */
  async findProducerHandoff(
    params: FindHarnessDomainProducerHandoffParams,
  ): Promise<HarnessDomainHandoff | null> {
    return this.prisma.harnessDomainHandoff.findFirst({
      where: {
        requestId: params.requestId,
        producerUnitId: params.producerUnitId,
        outputType: params.outputType,
        schemaVersion: params.schemaVersion,
        expiresAt: { gt: params.now },
      },
    });
  }

  /** Delete expired handoffs only after publication has succeeded or failed durably. */
  async deleteExpired(now: Date): Promise<number> {
    const deleted = await this.prisma.harnessDomainHandoff.deleteMany({
      where: {
        expiresAt: { lte: now },
        outbox: {
          is: {
            OR: [{ publishedAt: { not: null } }, { failedAt: { not: null } }],
          },
        },
      },
    });
    return deleted.count;
  }

  /** Read a bounded committed batch whose publication has no terminal outcome. */
  async listUnpublished(limit: number): Promise<HarnessDomainOutbox[]> {
    return this.prisma.harnessDomainOutbox.findMany({
      where: { publishedAt: null, failedAt: null },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
  }

  /** Record actual queue acceptance once; later relay winners remain harmless. */
  async markPublished(
    params: MarkHarnessPublicationPublishedParams,
  ): Promise<boolean> {
    const updated = await this.prisma.harnessDomainOutbox.updateMany({
      where: {
        eventId: params.eventId,
        publishedAt: null,
        failedAt: null,
      },
      data: {
        dispatchJobId: params.dispatchJobId,
        publishedAt: params.publishedAt,
        lastError: null,
      },
    });
    return updated.count === 1;
  }

  /** Mark only a permanent pre-publication failure, never a transient queue error. */
  async markFailed(
    params: MarkHarnessPublicationFailedParams,
  ): Promise<boolean> {
    const updated = await this.prisma.harnessDomainOutbox.updateMany({
      where: {
        eventId: params.eventId,
        publishedAt: null,
        failedAt: null,
      },
      data: { failedAt: params.failedAt, lastError: params.error },
    });
    return updated.count === 1;
  }

  private assertMatchingHandoff(
    handoff: HarnessDomainHandoff,
    params: CommitHarnessDomainOutputParams,
  ): void {
    const { envelope } = params;
    if (
      handoff.producerDomain !== envelope.domain ||
      handoff.outputRef !== envelope.outputRef ||
      handoff.sessionId !== (params.sessionId ?? null) ||
      handoff.conversationId !== (params.conversationId ?? null) ||
      !isDeepStrictEqual(handoff.payload, params.payload)
    )
      throw new Error(
        `Harness domain handoff conflicts with producer ${envelope.unitId}`,
      );
  }

  private assertMatchingOutbox(
    outbox: HarnessDomainOutbox,
    params: CommitHarnessDomainOutputParams,
  ): void {
    const existing = HarnessDomainOutputEnvelopeSchema.parse(outbox.envelope);
    const expected = params.envelope;
    if (
      outbox.requestId !== expected.requestId ||
      outbox.rootJobId !== params.rootJobId ||
      outbox.handoffRef !== expected.outputRef ||
      existing.unitId !== expected.unitId ||
      existing.domain !== expected.domain ||
      existing.outputType !== expected.outputType ||
      existing.schemaVersion !== expected.schemaVersion ||
      existing.outputRef !== expected.outputRef ||
      existing.occurredAt !== expected.occurredAt
    )
      throw new Error(
        `Harness domain outbox conflicts with event ${expected.eventId}`,
      );
  }
}
