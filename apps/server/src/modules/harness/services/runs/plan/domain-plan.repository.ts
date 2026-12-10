import { isDeepStrictEqual } from 'node:util';

import { Injectable } from '@nestjs/common';

import {
  type HarnessDomainDependency,
  type HarnessDomainRun,
  type HarnessDomainSubscription,
  type HarnessDomainUnit,
  Prisma,
} from '../../../../../generated/prisma/client.js';
import { HARNESS_DOMAIN_PLAN_VERSION } from '../harness-run.constant.js';
import { RunPrismaService } from '../persistence/run-prisma.service.js';

import { createDomainPlanHash } from './helpers/create-domain-plan-hash.helper.js';
import type {
  PersistHarnessDomainPlanParams,
  ResetUnfinishedDomainPlanParams,
} from './domain-plan.repository.types.js';
import {
  type HarnessInterpretationCheckpoint,
  HarnessInterpretationCheckpointSchema,
} from './harness-run-checkpoint.schema.js';

type LockedPlanRun = Pick<
  HarnessDomainRun,
  | 'planVersion'
  | 'planHash'
  | 'rootJobId'
  | 'attempt'
  | 'status'
  | 'interpretation'
>;

interface ReplayExistingPlanParams {
  run: LockedPlanRun;
  requestId: string;
  planHash: string;
  interpretation: HarnessInterpretationCheckpoint;
}

/** Owns immutable interpretation checkpoints and normalized plan topology. */
@Injectable()
export class DomainPlanRepository {
  constructor(private readonly persistence: RunPrismaService) {}

  /** Persist a final plan atomically or acknowledge an identical replay. */
  async persistPlan(params: PersistHarnessDomainPlanParams): Promise<boolean> {
    const planHash = createDomainPlanHash(params.plan);

    const interpretation = HarnessInterpretationCheckpointSchema.parse(
      JSON.parse(JSON.stringify(params.interpretation)) as unknown,
    );

    return this.persistence.transaction(async (transaction) => {
      const run = await this.lockWritableRun(transaction, params);

      if (run.planVersion !== null || run.planHash !== null)
        return this.replayExistingPlan(transaction, {
          run,
          requestId: params.requestId,
          planHash,
          interpretation,
        });

      await this.insertTopology(transaction, params);

      await transaction.harnessDomainRun.update({
        where: { requestId: params.requestId },
        data: {
          planVersion: HARNESS_DOMAIN_PLAN_VERSION,
          planHash,
          interpretation,
        },
      });

      return true;
    });
  }

  private async lockWritableRun(
    transaction: Prisma.TransactionClient,
    params: PersistHarnessDomainPlanParams,
  ): Promise<LockedPlanRun> {
    const locked = await transaction.$queryRaw<LockedPlanRun[]>`
      SELECT "planVersion", "planHash", "rootJobId", "attempt", "status", "interpretation"
      FROM "harness_domain_run"
      WHERE "requestId" = ${params.requestId}
      FOR UPDATE
    `;

    const run = locked[0];

    if (!run)
      throw new Error(
        `Harness domain run does not exist for request ${params.requestId}`,
      );

    if (run.rootJobId !== params.rootJobId)
      throw new Error(
        `Harness domain plan root job mismatch for request ${params.requestId}`,
      );

    if (run.attempt !== params.attempt)
      throw new Error(
        `Harness domain plan attempt is stale for request ${params.requestId}`,
      );

    if (run.status !== 'running')
      throw new Error(
        `Harness domain plan requires a running request ${params.requestId}`,
      );

    return run;
  }

  private async replayExistingPlan(
    transaction: Prisma.TransactionClient,
    params: ReplayExistingPlanParams,
  ): Promise<boolean> {
    const { run, requestId, planHash, interpretation } = params;
    if (
      run.planVersion !== HARNESS_DOMAIN_PLAN_VERSION ||
      run.planHash !== planHash
    )
      throw new Error(
        `Harness domain plan is already recorded for request ${requestId}`,
      );

    if (run.interpretation === null) {
      await transaction.harnessDomainRun.update({
        where: { requestId },
        data: { interpretation },
      });
      return true;
    }

    const existing = HarnessInterpretationCheckpointSchema.parse(
      run.interpretation,
    );

    if (!isDeepStrictEqual(existing, interpretation))
      throw new Error(
        `Harness domain interpretation is already recorded for request ${requestId}`,
      );

    return false;
  }

  private async insertTopology(
    transaction: Prisma.TransactionClient,
    params: PersistHarnessDomainPlanParams,
  ): Promise<void> {
    if (params.plan.units.length > 0) {
      await transaction.harnessDomainUnit.createMany({
        data: params.plan.units.map((unit, position) => ({
          requestId: params.requestId,
          unitId: unit.id,
          domain: unit.domain,
          task: unit.task,
          position,
          required: unit.required,
          activation: unit.activation,
          ...(unit.activation === 'parent'
            ? {
                state: 'queued' as const,
                queuedAt: new Date(),
                executionAttempt: 1,
              }
            : {}),
          ...(unit.input === undefined
            ? {}
            : { input: unit.input as Prisma.InputJsonValue }),
        })),
      });
    }

    if (params.plan.dependencies.length > 0)
      await transaction.harnessDomainDependency.createMany({
        data: params.plan.dependencies.map((dependency) => ({
          requestId: params.requestId,
          producerUnitId: dependency.producerUnitId,
          consumerUnitId: dependency.consumerUnitId,
          required: dependency.required,
        })),
      });

    if (params.plan.subscriptions.length > 0)
      await transaction.harnessDomainSubscription.createMany({
        data: params.plan.subscriptions.map((subscription) => ({
          requestId: params.requestId,
          subscriptionId: subscription.id,
          producerUnitId: subscription.producerUnitId,
          consumerUnitId: subscription.consumerUnitId,
          outputType: subscription.outputType,
          schemaVersion: subscription.schemaVersion,
          activation: subscription.activation,
          active: subscription.active,
        })),
      });
  }

  /** Clear edited-input topology through the caller's fresh-root transaction. */
  async reset(
    transaction: Prisma.TransactionClient,
    requestId: string,
  ): Promise<void> {
    await transaction.harnessDomainDependency.deleteMany({
      where: { requestId },
    });

    await transaction.harnessDomainSubscription.deleteMany({
      where: { requestId },
    });

    await transaction.harnessDomainUnit.deleteMany({ where: { requestId } });
  }

  /** Rebind an unchanged plan to a fresh root and retry only unfinished units. */
  async resetUnfinished(
    transaction: Prisma.TransactionClient,
    params: ResetUnfinishedDomainPlanParams,
  ): Promise<void> {
    const unfinished = await transaction.harnessDomainUnit.findMany({
      where: {
        requestId: params.requestId,
        state: { in: ['pending', 'queued', 'running', 'error'] },
      },
      select: { unitId: true },
    });

    const unfinishedIds = unfinished.map((unit) => unit.unitId);

    if (unfinishedIds.length > 0) {
      await transaction.harnessDomainDependency.updateMany({
        where: {
          requestId: params.requestId,
          producerUnitId: { in: unfinishedIds },
        },
        data: { outputRef: null },
      });

      await transaction.harnessDomainUnit.updateMany({
        where: {
          requestId: params.requestId,
          unitId: { in: unfinishedIds },
        },
        data: {
          state: 'pending',
          childJobId: null,
          outputRef: null,
          executionResult: Prisma.DbNull,
          error: null,
          queuedAt: null,
          dispatchedAt: null,
          executionAttempt: null,
        },
      });
      await transaction.harnessDomainUnit.updateMany({
        where: {
          requestId: params.requestId,
          unitId: { in: unfinishedIds },
          activation: 'parent',
        },
        data: {
          state: 'queued',
          queuedAt: new Date(),
          executionAttempt: 1,
        },
      });
    }

    await transaction.harnessDomainOutbox.updateMany({
      where: { requestId: params.requestId },
      data: {
        rootJobId: params.rootJobId,
        dispatchJobId: null,
        publishedAt: null,
        failedAt: null,
        lastError: null,
      },
    });
  }

  /** Load completed and pending units in deterministic plan order. */
  async listUnits(requestId: string): Promise<HarnessDomainUnit[]> {
    return this.persistence.client.harnessDomainUnit.findMany({
      where: { requestId },
      orderBy: { position: 'asc' },
    });
  }

  /** Load normalized dependency edges in deterministic order. */
  async listDependencies(
    requestId: string,
  ): Promise<HarnessDomainDependency[]> {
    return this.persistence.client.harnessDomainDependency.findMany({
      where: { requestId },
      orderBy: [{ producerUnitId: 'asc' }, { consumerUnitId: 'asc' }],
    });
  }

  /** Load every request-scoped subscription for deterministic checkpoint restore. */
  async listSubscriptions(
    requestId: string,
  ): Promise<HarnessDomainSubscription[]> {
    return this.persistence.client.harnessDomainSubscription.findMany({
      where: { requestId },
      orderBy: { subscriptionId: 'asc' },
    });
  }
}
