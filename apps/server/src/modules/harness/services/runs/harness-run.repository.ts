import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import {
  type HarnessDomainDependency,
  type HarnessDomainRun,
  type HarnessDomainSubscription,
  type HarnessDomainUnit,
  Prisma,
  PrismaClient,
} from '../../../../generated/prisma/client.js';
import type { DatabaseConfig } from '../../../database/configs/database-config.adapter.js';
import { DATABASE_CONFIG } from '../../../database/constants/database.constants.js';

import { createDomainPlanHash } from './create-domain-plan-hash.helper.js';
import { createDomainUnitChildJobId } from './create-domain-unit-child-job-id.helper.js';
import { HARNESS_DOMAIN_PLAN_VERSION } from './harness-run.constant.js';
import type {
  ClaimHarnessDomainUnitParams,
  CorrectHarnessStreamingFailureParams,
  FinishHarnessDomainRunParams,
  HarnessDomainRunFinishResult,
  HarnessDomainUnitClaim,
  ListActiveHarnessSubscriptionsParams,
  PersistHarnessDomainPlanParams,
  StartHarnessDomainRunParams,
} from './harness-run.repository.types.js';

/** Harness-owned durable run topology and atomic unit-claim repository. */
@Injectable()
export class HarnessRunRepository implements OnModuleInit, OnModuleDestroy {
  private _prisma: PrismaClient | null = null;

  constructor(
    @Inject(DATABASE_CONFIG)
    private readonly config: DatabaseConfig,
  ) {}

  private get prisma(): PrismaClient {
    if (!this._prisma)
      throw new Error('HarnessRunRepository has not been initialized');

    return this._prisma;
  }

  async onModuleInit(): Promise<void> {
    const adapter = new PrismaPg({ connectionString: this.config.url });
    this._prisma = new PrismaClient({ adapter });
  }

  async onModuleDestroy(): Promise<void> {
    await this._prisma?.$disconnect();
    this._prisma = null;
  }

  /** Start or resume only the matching root job and monotonic attempt. */
  async start(params: StartHarnessDomainRunParams): Promise<HarnessDomainRun> {
    if (!Number.isInteger(params.attempt) || params.attempt < 1)
      throw new Error('Harness run attempt must be a positive integer');

    const now = new Date();

    return this.prisma.$transaction(async (transaction) => {
      await transaction.harnessDomainRun.createMany({
        data: {
          requestId: params.requestId,
          rootJobId: params.rootJobId,
          attempt: params.attempt,
          status: 'running',
          startedAt: now,
        },
        skipDuplicates: true,
      });

      const locked = await transaction.$queryRaw<HarnessDomainRun[]>`
        SELECT *
        FROM "harness_domain_run"
        WHERE "requestId" = ${params.requestId}
        FOR UPDATE
      `;

      const run = locked[0];

      if (!run)
        throw new Error(
          `Harness domain run could not be started for request ${params.requestId}`,
        );

      if (run.rootJobId !== params.rootJobId) {
        if (run.status !== 'failed' || params.attempt !== 1)
          throw new Error(
            `Harness domain run root job mismatch for request ${params.requestId}`,
          );

        // Manual DLQ reinstatement creates a fresh BullMQ ID at attempt one.
        return transaction.harnessDomainRun.update({
          where: { requestId: params.requestId },
          data: {
            rootJobId: params.rootJobId,
            attempt: 1,
            status: 'running',
            startedAt: now,
            finishedAt: null,
          },
        });
      }

      if (run.attempt > params.attempt)
        throw new Error(
          `Harness domain run attempt is stale for request ${params.requestId}`,
        );

      const terminal =
        run.status === 'completed' ||
        run.status === 'failed' ||
        run.status === 'cancelled';

      const automaticFailureRetry =
        run.status === 'failed' && params.attempt > run.attempt;

      if (terminal && !automaticFailureRetry)
        throw new Error(
          `Harness domain run is already terminal for request ${params.requestId}`,
        );

      if (run.attempt === params.attempt && run.status === 'running')
        return run;

      return transaction.harnessDomainRun.update({
        where: { requestId: params.requestId },
        data: {
          attempt: params.attempt,
          status: 'running',
          startedAt: now,
          finishedAt: null,
        },
      });
    });
  }

  /**
   * Persist the final routed plan atomically. A repeated identical plan is
   * acknowledged without changing unit claims; a different plan is rejected.
   */
  async persistPlan(params: PersistHarnessDomainPlanParams): Promise<boolean> {
    const planHash = createDomainPlanHash(params.plan);

    return this.prisma.$transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<
        Pick<
          HarnessDomainRun,
          'planVersion' | 'planHash' | 'rootJobId' | 'attempt' | 'status'
        >[]
      >`
        SELECT "planVersion", "planHash", "rootJobId", "attempt", "status"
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

      if (run.planVersion !== null || run.planHash !== null) {
        if (
          run.planVersion === HARNESS_DOMAIN_PLAN_VERSION &&
          run.planHash === planHash
        )
          return false;

        throw new Error(
          `Harness domain plan is already recorded for request ${params.requestId}`,
        );
      }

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

      await transaction.harnessDomainRun.update({
        where: { requestId: params.requestId },
        data: {
          planVersion: HARNESS_DOMAIN_PLAN_VERSION,
          planHash,
        },
      });
      return true;
    });
  }

  /** Atomically reserve one pending unit before any BullMQ insertion. */
  async claimPendingUnit(
    params: ClaimHarnessDomainUnitParams,
  ): Promise<HarnessDomainUnitClaim | null> {
    const childJobId = createDomainUnitChildJobId(params);
    const claimed = await this.prisma.harnessDomainUnit.updateMany({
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

  /** Finish normally only from the current running attempt. */
  async finish(
    params: FinishHarnessDomainRunParams,
  ): Promise<HarnessDomainRunFinishResult> {
    const finished = await this.prisma.harnessDomainRun.updateMany({
      where: {
        requestId: params.requestId,
        rootJobId: params.rootJobId,
        attempt: params.attempt,
        status: 'running',
      },
      data: { status: params.status, finishedAt: new Date() },
    });

    if (finished.count === 1) return 'finished';
    return this.inspectFinish(params);
  }

  /** Correct only this attempt's completed state after terminal streaming throws. */
  async correctStreamingFailure(
    params: CorrectHarnessStreamingFailureParams,
  ): Promise<HarnessDomainRunFinishResult> {
    const corrected = await this.prisma.harnessDomainRun.updateMany({
      where: {
        requestId: params.requestId,
        rootJobId: params.rootJobId,
        attempt: params.attempt,
        status: 'completed',
      },
      data: { status: 'failed', finishedAt: new Date() },
    });

    if (corrected.count === 1) return 'finished';
    return this.inspectFinish({ ...params, status: 'failed' });
  }

  private async inspectFinish(
    params: FinishHarnessDomainRunParams,
  ): Promise<HarnessDomainRunFinishResult> {
    const run = await this.prisma.harnessDomainRun.findUnique({
      where: { requestId: params.requestId },
    });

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

  async findRun(requestId: string): Promise<HarnessDomainRun | null> {
    return this.prisma.harnessDomainRun.findUnique({ where: { requestId } });
  }

  async listUnits(requestId: string): Promise<HarnessDomainUnit[]> {
    return this.prisma.harnessDomainUnit.findMany({
      where: { requestId },
      orderBy: { position: 'asc' },
    });
  }

  /** Query normalized consumers for one producer without loading the run. */
  async listDependenciesByProducer(
    requestId: string,
    producerUnitId: string,
  ): Promise<HarnessDomainDependency[]> {
    return this.prisma.harnessDomainDependency.findMany({
      where: { requestId, producerUnitId },
      orderBy: { consumerUnitId: 'asc' },
    });
  }

  /** Load only active exact-version subscriptions for later output dispatch. */
  async listActiveSubscriptions(
    params: ListActiveHarnessSubscriptionsParams,
  ): Promise<HarnessDomainSubscription[]> {
    return this.prisma.harnessDomainSubscription.findMany({
      where: {
        requestId: params.requestId,
        producerUnitId: params.producerUnitId,
        outputType: params.outputType,
        schemaVersion: params.schemaVersion,
        active: true,
      },
      orderBy: { subscriptionId: 'asc' },
    });
  }
}
