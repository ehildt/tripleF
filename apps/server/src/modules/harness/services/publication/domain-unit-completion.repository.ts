import { isDeepStrictEqual } from 'node:util';

import { Injectable } from '@nestjs/common';

import {
  type HarnessDomainUnit,
  Prisma,
} from '../../../../generated/prisma/client.js';

import type {
  CompleteDomainUnitParams,
  DomainUnitRunFenceParams,
  FindDomainUnitCompletionParams,
} from './domain-unit-completion.repository.types.js';

/** Owns producer-unit reads, current-run fencing, and guarded done transitions. */
@Injectable()
export class DomainUnitCompletionRepository {
  /** Read one request-local producer inside the caller's transaction. */
  async find(
    transaction: Prisma.TransactionClient,
    params: FindDomainUnitCompletionParams,
  ): Promise<HarnessDomainUnit | null> {
    return transaction.harnessDomainUnit.findUnique({
      where: {
        requestId_unitId: {
          requestId: params.requestId,
          unitId: params.unitId,
        },
      },
    });
  }

  /** Reject done replay or concurrent completion from a stale root or attempt. */
  async assertCurrentRun(
    transaction: Prisma.TransactionClient,
    params: DomainUnitRunFenceParams,
  ): Promise<void> {
    const run = await transaction.harnessDomainRun.findUnique({
      where: { requestId: params.requestId },
      select: { rootJobId: true, attempt: true },
    });

    if (
      !run ||
      run.rootJobId !== params.rootJobId ||
      run.attempt !== params.attempt
    )
      throw new Error(
        `Harness domain unit completion is stale for producer ${params.unitId}`,
      );
  }

  /** Transition one active current-run producer and validate its final state. */
  async completeActive(
    transaction: Prisma.TransactionClient,
    params: CompleteDomainUnitParams,
  ): Promise<HarnessDomainUnit> {
    const completion = await transaction.harnessDomainUnit.updateMany({
      where: {
        requestId: params.requestId,
        unitId: params.unitId,
        domain: params.domain,
        state: { in: ['queued', 'running'] },
        executionAttempt: params.executionAttempt,
        outputRef: null,
        run: {
          is: {
            status: params.required
              ? 'running'
              : { in: ['running', 'completed'] },
            rootJobId: params.rootJobId,
            attempt: params.attempt,
            cancelRequestedAt: null,
          },
        },
      },
      data: {
        state: 'done',
        outputRef: params.outputRef,
        executionResult: params.snapshot as Prisma.InputJsonValue,
        error: null,
      },
    });

    if (completion.count > 1)
      throw new Error(
        `Harness domain unit completion is ambiguous for ${params.unitId}`,
      );

    // A zero count is valid only for a concurrent same-attempt winner.
    if (completion.count === 0)
      await this.assertCurrentRun(transaction, params);

    const unit = await this.find(transaction, {
      requestId: params.requestId,
      unitId: params.unitId,
    });

    if (!unit)
      throw new Error(
        `Harness domain unit completion target is missing for ${params.unitId}`,
      );

    this.assertCompleted(unit, params);
    return unit;
  }

  /** Validate the complete durable producer state on every done replay. */
  assertCompleted(
    unit: HarnessDomainUnit,
    params: CompleteDomainUnitParams,
  ): void {
    if (
      unit.domain !== params.domain ||
      unit.state !== 'done' ||
      unit.outputRef !== params.outputRef ||
      unit.executionAttempt !== params.executionAttempt ||
      unit.error !== null ||
      !isDeepStrictEqual(unit.executionResult, params.snapshot)
    )
      throw new Error(
        `Harness domain unit completion conflicts with producer ${params.unitId}`,
      );
  }
}
