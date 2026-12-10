import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../../../generated/prisma/client.js';
import { RunPrismaService } from '../persistence/run-prisma.service.js';

import { createDomainUnitChildJobId } from './helpers/create-domain-unit-child-job-id.helper.js';
import type {
  ClaimHarnessDomainUnitParams,
  HarnessDomainUnitClaim,
  MarkDomainUnitDispatchedParams,
  MarkDomainUnitDispatchedResult,
} from './domain-unit-claim.repository.types.js';

/** Owns atomic pending-to-queued claims before BullMQ insertion. */
@Injectable()
export class DomainUnitClaimRepository {
  constructor(private readonly persistence: RunPrismaService) {}

  /** Atomically reserve one current-run unit and its generation-scoped child ID. */
  async claimPendingUnit(
    params: ClaimHarnessDomainUnitParams,
  ): Promise<HarnessDomainUnitClaim | null> {
    return this.claimPendingUnitIn(this.persistence.client, params);
  }

  /** Claim through an existing dependency-join transaction when supplied. */
  async claimPendingUnitIn(
    transaction: Prisma.TransactionClient,
    params: ClaimHarnessDomainUnitParams,
  ): Promise<HarnessDomainUnitClaim | null> {
    const childJobId = createDomainUnitChildJobId(params);
    const claimed = await transaction.harnessDomainUnit.updateMany({
      where: {
        requestId: params.requestId,
        unitId: params.unitId,
        activation: params.activation,
        state: 'pending',
        childJobId: null,
        run: {
          is: {
            status: params.required
              ? 'running'
              : { in: ['running', 'completed'] },
            rootJobId: params.rootJobId,
            attempt: params.attempt,
          },
        },
      },
      data: {
        state: 'queued',
        childJobId,
        queuedAt: new Date(),
      },
    });

    if (claimed.count === 0) return null;

    return {
      requestId: params.requestId,
      unitId: params.unitId,
      childJobId,
    };
  }

  /** Confirm queue acceptance once, unless the claim was cancelled or superseded. */
  async markDispatched(
    params: MarkDomainUnitDispatchedParams,
  ): Promise<MarkDomainUnitDispatchedResult> {
    const updated = await this.persistence.client.harnessDomainUnit.updateMany({
      where: {
        requestId: params.requestId,
        unitId: params.unitId,
        childJobId: params.childJobId,
        dispatchedAt: null,
        state: { in: ['queued', 'running', 'done'] },
        run: {
          is: {
            rootJobId: params.rootJobId,
            attempt: params.attempt,
            cancelRequestedAt: null,
          },
        },
      },
      data: { dispatchedAt: new Date() },
    });

    if (updated.count === 1) return 'confirmed';

    if (updated.count > 1)
      throw new Error(
        `Harness domain unit dispatch is ambiguous for ${params.unitId}`,
      );

    const existing = await this.persistence.client.harnessDomainUnit.findFirst({
      where: {
        requestId: params.requestId,
        unitId: params.unitId,
        run: {
          is: { rootJobId: params.rootJobId, attempt: params.attempt },
        },
      },
      include: { run: { select: { cancelRequestedAt: true } } },
    });

    if (
      !existing ||
      existing.run.cancelRequestedAt ||
      existing.state === 'cancelled' ||
      existing.state === 'skipped'
    )
      return 'rejected';

    if (
      existing.childJobId === params.childJobId &&
      existing.dispatchedAt !== null
    )
      return 'confirmed';

    throw new Error(
      `Harness domain unit dispatch is stale for producer ${params.unitId}`,
    );
  }
}
