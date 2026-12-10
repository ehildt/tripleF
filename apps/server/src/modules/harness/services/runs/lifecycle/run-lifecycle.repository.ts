import { Injectable } from '@nestjs/common';

import type { HarnessDomainRun } from '../../../../../generated/prisma/client.js';
import { DomainUnitCancellationRepository } from '../cancellation/domain-unit-cancellation.repository.js';
import { RunPrismaService } from '../persistence/run-prisma.service.js';

import type {
  CorrectHarnessStreamingFailureParams,
  FailHarnessDomainRunParams,
  FinishHarnessDomainRunParams,
  HarnessDomainRunFailureResult,
  HarnessDomainRunFinishResult,
  RunFailureOperation,
} from './run-lifecycle.repository.types.js';

/** Owns guarded root terminal transitions and durable run reads. */
@Injectable()
export class RunLifecycleRepository {
  constructor(
    private readonly persistence: RunPrismaService,
    private readonly unitCancellation: DomainUnitCancellationRepository,
  ) {}

  /** Finish normally only from the current running attempt. */
  async finish(
    params: FinishHarnessDomainRunParams,
  ): Promise<HarnessDomainRunFinishResult> {
    if (params.status === 'cancelled') return this.finishCancelled(params);

    const finished = await this.persistence.client.harnessDomainRun.updateMany({
      where: {
        requestId: params.requestId,
        rootJobId: params.rootJobId,
        attempt: params.attempt,
        status: 'running',
        cancelRequestedAt: null,
      },
      data: { status: params.status, finishedAt: new Date() },
    });

    if (finished.count === 1) return 'finished';

    const current = await this.findRun(params.requestId);

    if (
      current?.cancelRequestedAt &&
      current.status === 'running' &&
      current.rootJobId === params.rootJobId &&
      current.attempt === params.attempt
    ) {
      const cancelled = await this.finishCancelled({
        ...params,
        status: 'cancelled',
      });

      if (cancelled === 'finished' || cancelled === 'already-terminal')
        return 'already-terminal';
    }

    return this.inspectFinish(params, current);
  }

  /** Cancel the root and all still-unfinished units as one terminal transaction. */
  private async finishCancelled(
    params: FinishHarnessDomainRunParams,
  ): Promise<HarnessDomainRunFinishResult> {
    const finished = await this.persistence.transaction(async (transaction) => {
      const result = await transaction.harnessDomainRun.updateMany({
        where: {
          requestId: params.requestId,
          rootJobId: params.rootJobId,
          attempt: params.attempt,
          status: 'running',
        },
        data: { status: 'cancelled', finishedAt: new Date() },
      });

      if (result.count !== 1) return false;

      await this.unitCancellation.cancelUnfinished(
        transaction,
        params.requestId,
      );

      return true;
    });

    return finished ? 'finished' : this.inspectFinish(params);
  }

  /** Lock the run and commit its failed state and DLQ participant atomically. */
  async fail<Result>(
    params: FailHarnessDomainRunParams,
    onFailure: RunFailureOperation<Result>,
    includeSuperseded = true,
  ): Promise<HarnessDomainRunFailureResult<Result>> {
    return this.persistence.transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<HarnessDomainRun[]>`
        SELECT * FROM "harness_domain_run"
        WHERE "requestId" = ${params.requestId}
        FOR UPDATE
      `;

      const current = locked[0] ?? null;

      if (
        current?.status === 'running' &&
        current.cancelRequestedAt &&
        current.rootJobId === params.rootJobId &&
        current.attempt === params.attempt
      ) {
        await transaction.harnessDomainRun.update({
          where: { requestId: params.requestId },
          data: { status: 'cancelled', finishedAt: new Date() },
        });

        await this.unitCancellation.cancelUnfinished(
          transaction,
          params.requestId,
        );

        return { result: 'already-terminal', outcome: null };
      }

      const finished = await transaction.harnessDomainRun.updateMany({
        data: { status: 'failed', finishedAt: new Date() },
        where: {
          requestId: params.requestId,
          rootJobId: params.rootJobId,
          attempt: params.attempt,
          status: 'running',
          cancelRequestedAt: null,
        },
      });

      const result: HarnessDomainRunFinishResult =
        finished.count === 1
          ? 'finished'
          : await this.inspectFinish(params, current);

      if (
        result === 'unfinalized' ||
        (result === 'superseded' && !includeSuperseded)
      )
        return { result, outcome: null };

      return { result, outcome: await onFailure(transaction, current) };
    });
  }

  /** Correct only this attempt's completed state after terminal streaming throws. */
  async correctStreamingFailure(
    params: CorrectHarnessStreamingFailureParams,
  ): Promise<HarnessDomainRunFinishResult> {
    const corrected = await this.persistence.client.harnessDomainRun.updateMany(
      {
        data: { status: 'failed', finishedAt: new Date() },
        where: {
          requestId: params.requestId,
          rootJobId: params.rootJobId,
          attempt: params.attempt,
          status: 'completed',
        },
      },
    );

    if (corrected.count === 1) return 'finished';
    return this.inspectFinish({ ...params, status: 'failed' });
  }

  private async inspectFinish(
    params: FinishHarnessDomainRunParams,
    current?: HarnessDomainRun | null,
  ): Promise<HarnessDomainRunFinishResult> {
    const run =
      current === undefined ? await this.findRun(params.requestId) : current;

    if (!run) return 'not-found';
    if (run.rootJobId !== params.rootJobId) return 'unowned';
    if (run.attempt > params.attempt) return 'superseded';

    if (
      run.attempt === params.attempt &&
      run.status !== 'running' &&
      run.status === params.status
    )
      return 'already-terminal';

    return 'unfinalized';
  }

  /** Read one complete durable run for checkpoint and parent coordination. */
  async findRun(requestId: string): Promise<HarnessDomainRun | null> {
    return this.persistence.client.harnessDomainRun.findUnique({
      where: { requestId },
    });
  }
}
