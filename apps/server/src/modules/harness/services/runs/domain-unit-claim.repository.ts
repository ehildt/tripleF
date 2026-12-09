import { Injectable } from '@nestjs/common';

import { createDomainUnitChildJobId } from './create-domain-unit-child-job-id.helper.js';
import type {
  ClaimHarnessDomainUnitParams,
  HarnessDomainUnitClaim,
} from './domain-unit-claim.repository.types.js';
import { RunPrismaService } from './run-prisma.service.js';

/** Owns atomic pending-to-queued claims before BullMQ insertion. */
@Injectable()
export class DomainUnitClaimRepository {
  constructor(private readonly persistence: RunPrismaService) {}

  /** Atomically reserve one current-run unit and its generation-scoped child ID. */
  async claimPendingUnit(
    params: ClaimHarnessDomainUnitParams,
  ): Promise<HarnessDomainUnitClaim | null> {
    const childJobId = createDomainUnitChildJobId(params);
    const claimed = await this.persistence.client.harnessDomainUnit.updateMany({
      where: {
        requestId: params.requestId,
        unitId: params.unitId,
        activation: params.activation,
        state: 'pending',
        childJobId: null,
        run: {
          is: {
            status: 'running',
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
}
