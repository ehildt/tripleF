import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../../../generated/prisma/client.js';

/** Owns request-wide cancellation of unfinished domain-unit executions. */
@Injectable()
export class DomainUnitCancellationRepository {
  /** Cancel pending or active units through the caller's transaction. */
  async cancelUnfinished(
    transaction: Prisma.TransactionClient,
    requestId: string,
  ): Promise<void> {
    await transaction.harnessDomainUnit.updateMany({
      where: {
        requestId,
        state: { in: ['pending', 'queued', 'running'] },
      },
      data: { state: 'cancelled', error: null },
    });
  }
}
