import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../../generated/prisma/client.js';

import { HandoffRepository } from './handoff.repository.js';
import { OutboxRepository } from './outbox.repository.js';
import type {
  CommitHarnessDomainOutputParams,
  CommitHarnessDomainOutputResult,
} from './output-commit.service.types.js';
import { PublicationPrismaService } from './publication-prisma.service.js';

/** Atomically composes durable handoff and outbox persistence. */
@Injectable()
export class OutputCommitService {
  constructor(
    private readonly persistence: PublicationPrismaService,
    private readonly handoffs: HandoffRepository,
    private readonly outbox: OutboxRepository,
  ) {}

  /** Commit concurrently or return the identical existing durable state. */
  async commit(
    params: CommitHarnessDomainOutputParams,
  ): Promise<CommitHarnessDomainOutputResult> {
    return this.persistence.transaction((transaction) =>
      this.commitIn(transaction, params),
    );
  }

  /** Commit output through the caller's existing interactive transaction. */
  async commitIn(
    transaction: Prisma.TransactionClient,
    params: CommitHarnessDomainOutputParams,
  ): Promise<CommitHarnessDomainOutputResult> {
    const { envelope } = params;
    const handoffResult = await this.handoffs.createOrMatch(transaction, {
      envelope,
      payload: params.payload,
      sessionId: params.sessionId,
      conversationId: params.conversationId,
    });

    const outboxResult = await this.outbox.createOrMatch(transaction, {
      envelope,
      rootJobId: params.rootJobId,
    });

    return {
      created: handoffResult.created && outboxResult.created,
      handoff: handoffResult.handoff,
      outbox: outboxResult.outbox,
    };
  }

  /** Read and validate existing output without recreating cleaned-up state. */
  async readMatchingIn(
    transaction: Prisma.TransactionClient,
    params: CommitHarnessDomainOutputParams,
  ): Promise<CommitHarnessDomainOutputResult | null> {
    const { envelope } = params;

    const handoff = await this.handoffs.findCommitted(transaction, {
      requestId: envelope.requestId,
      producerUnitId: envelope.unitId,
      outputType: envelope.outputType,
      schemaVersion: envelope.schemaVersion,
    });

    const outbox = await this.outbox.findCommitted(transaction, {
      eventId: envelope.eventId,
    });

    if (!handoff || !outbox) return null;
    this.handoffs.assertMatching(handoff, params);
    this.outbox.assertMatching(outbox, params);
    return { created: false, handoff, outbox };
  }
}
