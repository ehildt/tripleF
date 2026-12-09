import { Injectable } from '@nestjs/common';

import {
  type HarnessDomainOutbox,
  Prisma,
} from '../../../../generated/prisma/client.js';

import type {
  CommitOutboxParams,
  CommitOutboxResult,
  FindCommittedOutboxParams,
  MarkHarnessPublicationFailedParams,
  MarkHarnessPublicationPublishedParams,
} from './outbox.repository.types.js';
import { HarnessDomainOutputEnvelopeSchema } from './output-envelope.schema.js';
import { PublicationPrismaService } from './publication-prisma.service.js';

/** Owns durable outbox writes and conditional publication transitions. */
@Injectable()
export class OutboxRepository {
  constructor(private readonly persistence: PublicationPrismaService) {}

  /** Insert concurrently or return the identical existing outbound event. */
  async createOrMatch(
    transaction: Prisma.TransactionClient,
    params: CommitOutboxParams,
  ): Promise<CommitOutboxResult> {
    const { envelope } = params;
    const inserted = await transaction.harnessDomainOutbox.createMany({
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

    const outbox = await this.findCommitted(transaction, {
      eventId: envelope.eventId,
    });

    if (!outbox)
      throw new Error(
        `Harness domain outbox could not be committed for event ${envelope.eventId}`,
      );

    this.assertMatching(outbox, params);
    return { created: inserted.count === 1, outbox };
  }

  /** Read one event inside the caller's transaction. */
  async findCommitted(
    transaction: Prisma.TransactionClient,
    params: FindCommittedOutboxParams,
  ): Promise<HarnessDomainOutbox | null> {
    return transaction.harnessDomainOutbox.findUnique({
      where: { eventId: params.eventId },
    });
  }

  /** Reject event, root, descriptor, or reference drift on replay. */
  assertMatching(
    outbox: HarnessDomainOutbox,
    params: CommitOutboxParams,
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

  /** Read one event by its stable identity for consumer-side validation. */
  async findByEventId(eventId: string): Promise<HarnessDomainOutbox | null> {
    return this.persistence.client.harnessDomainOutbox.findUnique({
      where: { eventId },
    });
  }

  /** Read a bounded committed batch whose publication has no terminal outcome. */
  async listUnpublished(limit: number): Promise<HarnessDomainOutbox[]> {
    return this.persistence.client.harnessDomainOutbox.findMany({
      where: { publishedAt: null, failedAt: null },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
  }

  /** Record actual queue acceptance once; later relay winners remain harmless. */
  async markPublished(
    params: MarkHarnessPublicationPublishedParams,
  ): Promise<boolean> {
    const updated =
      await this.persistence.client.harnessDomainOutbox.updateMany({
        where: {
          eventId: params.eventId,
          rootJobId: params.rootJobId,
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
    const updated =
      await this.persistence.client.harnessDomainOutbox.updateMany({
        where: {
          eventId: params.eventId,
          rootJobId: params.rootJobId,
          publishedAt: null,
          failedAt: null,
        },
        data: { failedAt: params.failedAt, lastError: params.error },
      });

    return updated.count === 1;
  }
}
