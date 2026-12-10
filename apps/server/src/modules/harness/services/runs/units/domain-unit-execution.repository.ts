import { Injectable } from '@nestjs/common';

import type {
  HarnessDomainRunStatus,
  HarnessDomainUnit,
} from '../../../../../generated/prisma/client.js';
import { RunPrismaService } from '../persistence/run-prisma.service.js';

import type {
  BeginDomainUnitExecutionParams,
  FailDomainUnitExecutionParams,
} from './domain-unit-execution.repository.types.js';

type CurrentDomainUnit = HarnessDomainUnit & {
  run: { status: HarnessDomainRunStatus };
};

/** Owns worker-side execution fencing and terminal child failure state. */
@Injectable()
export class DomainUnitExecutionRepository {
  constructor(private readonly persistence: RunPrismaService) {}

  /** Begin only the claimed current-root child; completed work remains read-only. */
  async begin(
    params: BeginDomainUnitExecutionParams,
  ): Promise<HarnessDomainUnit> {
    if (
      !Number.isInteger(params.executionAttempt) ||
      params.executionAttempt < 1
    )
      throw new Error(
        'Harness domain child execution attempt must be positive',
      );

    const existing = await this.findCurrent(params);

    if (!existing || existing.childJobId !== params.childJobId)
      throw new Error(
        `Harness domain child is stale for producer ${params.unitId}`,
      );

    this.assertRunAllowsExecution(existing);

    if (existing.state === 'done') return existing;

    if (existing.state !== 'queued' && existing.state !== 'running')
      throw new Error(
        `Harness domain child is not executable for producer ${params.unitId}`,
      );

    const started = await this.persistence.client.harnessDomainUnit.updateMany({
      where: {
        requestId: params.requestId,
        unitId: params.unitId,
        childJobId: params.childJobId,
        state: { in: ['queued', 'running'] },
        OR: [
          { executionAttempt: null },
          { executionAttempt: { lt: params.executionAttempt } },
        ],
        run: {
          is: {
            status: existing.required
              ? 'running'
              : { in: ['running', 'completed'] },
            rootJobId: params.rootJobId,
            attempt: params.attempt,
            cancelRequestedAt: null,
          },
        },
      },
      data: {
        state: 'running',
        error: null,
        executionAttempt: params.executionAttempt,
      },
    });

    if (started.count === 1) {
      const current = await this.findCurrent(params);
      if (current?.executionAttempt === params.executionAttempt) return current;
    }

    const completed = await this.findCurrent(params);
    if (completed?.state === 'done') return completed;

    throw new Error(
      `Harness domain child could not start for producer ${params.unitId}`,
    );
  }

  /** Record an exhausted child failure only while its root policy permits it. */
  async fail(params: FailDomainUnitExecutionParams): Promise<boolean> {
    const existing = await this.findCurrent(params);
    if (!existing || existing.childJobId !== params.childJobId) return false;
    if (!this.runAllowsFailure(existing)) return false;

    const failed = await this.persistence.client.harnessDomainUnit.updateMany({
      where: {
        requestId: params.requestId,
        unitId: params.unitId,
        childJobId: params.childJobId,
        state: { in: ['queued', 'running'] },
        OR: [
          { executionAttempt: null },
          { executionAttempt: params.executionAttempt },
        ],
        run: {
          is: {
            status: existing.required
              ? { in: ['running', 'failed'] }
              : { in: ['running', 'completed', 'failed'] },
            rootJobId: params.rootJobId,
            attempt: params.attempt,
          },
        },
      },
      data: { state: 'error', error: params.error },
    });
    return failed.count === 1;
  }

  /** Record permanent user cancellation without creating a retryable failure. */
  async cancel(params: BeginDomainUnitExecutionParams): Promise<boolean> {
    const existing = await this.findCurrent(params);
    if (!existing || existing.childJobId !== params.childJobId) return false;
    if (!this.runAllowsExecution(existing)) return false;

    const cancelled =
      await this.persistence.client.harnessDomainUnit.updateMany({
        where: {
          requestId: params.requestId,
          unitId: params.unitId,
          childJobId: params.childJobId,
          state: { in: ['queued', 'running'] },
          OR: [
            { executionAttempt: null },
            { executionAttempt: params.executionAttempt },
          ],
          run: {
            is: {
              status: existing.required
                ? 'running'
                : { in: ['running', 'completed'] },
              rootJobId: params.rootJobId,
              attempt: params.attempt,
            },
          },
        },
        data: { state: 'cancelled', error: null },
      });
    return cancelled.count === 1;
  }

  private async findCurrent(
    params: BeginDomainUnitExecutionParams,
  ): Promise<CurrentDomainUnit | null> {
    return this.persistence.client.harnessDomainUnit.findFirst({
      where: {
        requestId: params.requestId,
        unitId: params.unitId,
        run: { is: { rootJobId: params.rootJobId, attempt: params.attempt } },
      },
      include: { run: { select: { status: true } } },
    });
  }

  private assertRunAllowsExecution(unit: CurrentDomainUnit): void {
    if (!this.runAllowsExecution(unit))
      throw new Error(
        `Harness domain child is stale for producer ${unit.unitId}`,
      );
  }

  /** Failed-root bookkeeping is safe after parent terminal ownership. */
  private runAllowsFailure(unit: CurrentDomainUnit): boolean {
    return (
      unit.run.status === 'running' ||
      unit.run.status === 'completed' ||
      unit.run.status === 'failed'
    );
  }

  private runAllowsExecution(unit: CurrentDomainUnit): boolean {
    return unit.required
      ? unit.run.status === 'running'
      : unit.run.status === 'running' || unit.run.status === 'completed';
  }
}
