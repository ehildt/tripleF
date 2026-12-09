import { isDeepStrictEqual } from 'node:util';

import { Injectable } from '@nestjs/common';

import {
  type HarnessDomainHandoff,
  Prisma,
} from '../../../../generated/prisma/client.js';

import type {
  CommitHandoffParams,
  CommitHandoffResult,
  FindCommittedHandoffParams,
  FindHarnessDomainHandoffParams,
  FindHarnessDomainProducerHandoffParams,
} from './handoff.repository.types.js';
import { PublicationPrismaService } from './publication-prisma.service.js';

/** Owns durable handoff writes, matching reads, and retention cleanup. */
@Injectable()
export class HandoffRepository {
  constructor(private readonly persistence: PublicationPrismaService) {}

  /** Insert concurrently or return the identical existing handoff. */
  async createOrMatch(
    transaction: Prisma.TransactionClient,
    params: CommitHandoffParams,
  ): Promise<CommitHandoffResult> {
    const { envelope } = params;
    const inserted = await transaction.harnessDomainHandoff.createMany({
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

    const handoff = await this.findCommitted(transaction, {
      requestId: envelope.requestId,
      producerUnitId: envelope.unitId,
      outputType: envelope.outputType,
      schemaVersion: envelope.schemaVersion,
    });

    if (!handoff)
      throw new Error(
        `Harness domain handoff could not be committed for producer ${envelope.unitId}`,
      );

    this.assertMatching(handoff, params);
    return { created: inserted.count === 1, handoff };
  }

  /** Read one exact descriptor identity inside the caller's transaction. */
  async findCommitted(
    transaction: Prisma.TransactionClient,
    params: FindCommittedHandoffParams,
  ): Promise<HarnessDomainHandoff | null> {
    return transaction.harnessDomainHandoff.findUnique({
      where: {
        requestId_producerUnitId_outputType_schemaVersion: {
          requestId: params.requestId,
          producerUnitId: params.producerUnitId,
          outputType: params.outputType,
          schemaVersion: params.schemaVersion,
        },
      },
    });
  }

  /** Reject payload, producer, or scope drift without extending retention. */
  assertMatching(
    handoff: HarnessDomainHandoff,
    params: CommitHandoffParams,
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

  /** Read one handoff only when its request/reference match and it is unexpired. */
  async findHandoff(
    params: FindHarnessDomainHandoffParams,
  ): Promise<HarnessDomainHandoff | null> {
    return this.persistence.client.harnessDomainHandoff.findFirst({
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
    return this.persistence.client.harnessDomainHandoff.findFirst({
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
    const deleted =
      await this.persistence.client.harnessDomainHandoff.deleteMany({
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
}
