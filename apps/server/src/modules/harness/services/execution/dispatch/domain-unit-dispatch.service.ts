import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';

import {
  type HarnessDomainRun,
  type HarnessDomainUnit,
  Prisma,
} from '../../../../../generated/prisma/client.js';
import { HARNESS_QUEUE } from '../../../../queue/constants/queue.constants.js';
import {
  type DomainUnitJobPayload,
  DomainUnitJobPayloadSchema,
} from '../../../jobs/payloads/domain-unit-job-payload.schema.js';
import { RunPrismaService } from '../../runs/persistence/run-prisma.service.js';
import { DomainUnitClaimRepository } from '../../runs/units/domain-unit-claim.repository.js';
import type { HarnessDomainUnitClaim } from '../../runs/units/domain-unit-claim.repository.types.js';

import type {
  DomainUnitDispatchResult,
  EnsureDomainUnitDispatchParams,
} from './domain-unit-dispatch.service.types.js';

type DispatchDecision =
  | { status: 'deferred' | 'running' | 'done' | 'skipped'; childJobId?: string }
  | {
      status: 'enqueue';
      claim: HarnessDomainUnitClaim;
      required: boolean;
      attempt: number;
    };

/** Claims dependency-ready units and confirms their separate BullMQ jobs. */
@Injectable()
export class DomainUnitDispatchService {
  constructor(
    @InjectQueue(HARNESS_QUEUE) private readonly queue: Queue,
    private readonly persistence: RunPrismaService,
    private readonly claims: DomainUnitClaimRepository,
  ) {}

  /** Claim only a fully joined unit, then enqueue and durably confirm it. */
  async ensureEligible(
    params: EnsureDomainUnitDispatchParams,
  ): Promise<DomainUnitDispatchResult> {
    const identity = DomainUnitJobPayloadSchema.omit({ attempt: true }).parse({
      kind: 'domain-unit',
      requestId: params.requestId,
      rootJobId: params.rootJobId,
      unitId: params.unitId,
    });
    const decision = await this.persistence.transaction((transaction) =>
      this.decide(transaction, params),
    );

    if (decision.status !== 'enqueue') return decision;

    const payload = {
      ...identity,
      attempt: decision.attempt,
    } satisfies DomainUnitJobPayload;

    const job = await this.queue.add('domain-unit', payload, {
      jobId: decision.claim.childJobId,
      ...(decision.required
        ? {
            parent: {
              id: params.rootJobId,
              queue: this.queue.qualifiedName,
            },
            continueParentOnFailure: true,
          }
        : {}),
    });

    if (!job || job.id !== decision.claim.childJobId)
      throw new Error(
        `Harness domain child could not be queued for producer ${params.unitId}`,
      );

    const confirmation = await this.claims.markDispatched({
      requestId: params.requestId,
      rootJobId: params.rootJobId,
      attempt: decision.attempt,
      unitId: params.unitId,
      childJobId: decision.claim.childJobId,
    });

    if (confirmation === 'rejected')
      return { status: 'skipped', childJobId: decision.claim.childJobId };

    return {
      status: 'dispatched',
      childJobId: decision.claim.childJobId,
    };
  }

  private async decide(
    transaction: Prisma.TransactionClient,
    params: EnsureDomainUnitDispatchParams,
  ): Promise<DispatchDecision> {
    const run = await this.lockRun(transaction, params);
    const attempt = DomainUnitJobPayloadSchema.shape.attempt.parse(run.attempt);

    if (run.status !== 'running' && run.status !== 'completed')
      return { status: 'skipped' };

    if (run.cancelRequestedAt) return { status: 'skipped' };

    const unit = await transaction.harnessDomainUnit.findUnique({
      where: {
        requestId_unitId: {
          requestId: params.requestId,
          unitId: params.unitId,
        },
      },
    });

    if (!unit)
      throw new Error(`Harness domain unit is missing for ${params.unitId}`);

    if (unit.activation !== params.activation)
      throw new Error(
        `Harness domain unit activation mismatch for ${params.unitId}`,
      );

    if (unit.state === 'done')
      return { status: 'done', childJobId: unit.childJobId ?? undefined };

    if (unit.state === 'error')
      throw new Error(
        `Harness domain unit ${params.unitId} failed: ${unit.error ?? 'unknown error'}`,
      );

    if (unit.state === 'cancelled' || unit.state === 'skipped')
      return { status: 'skipped', childJobId: unit.childJobId ?? undefined };

    if (unit.required && run.status !== 'running')
      throw new Error(
        `Required domain unit cannot dispatch after parent completion: ${params.unitId}`,
      );

    if (unit.state === 'pending')
      return this.claimPending(transaction, params, attempt, unit);

    if (!unit.childJobId)
      throw new Error(
        `Harness domain unit has no child identity for ${params.unitId}`,
      );

    const claim = {
      requestId: params.requestId,
      unitId: params.unitId,
      childJobId: unit.childJobId,
    };

    if (unit.dispatchedAt === null)
      return {
        status: 'enqueue',
        claim,
        required: unit.required,
        attempt,
      };

    return { status: 'running', childJobId: unit.childJobId };
  }

  private async claimPending(
    transaction: Prisma.TransactionClient,
    params: EnsureDomainUnitDispatchParams,
    attempt: number,
    unit: HarnessDomainUnit,
  ): Promise<DispatchDecision> {
    if (!(await this.dependenciesReady(transaction, params)))
      return { status: 'deferred' };

    const claim = await this.claims.claimPendingUnitIn(transaction, {
      requestId: params.requestId,
      rootJobId: params.rootJobId,
      attempt,
      unitId: params.unitId,
      activation: params.activation,
      required: unit.required,
    });

    if (!claim)
      throw new Error(
        `Harness domain unit claim is ambiguous for ${params.unitId}`,
      );

    return {
      status: 'enqueue',
      claim,
      required: unit.required,
      attempt,
    };
  }

  private async dependenciesReady(
    transaction: Prisma.TransactionClient,
    params: EnsureDomainUnitDispatchParams,
  ): Promise<boolean> {
    const dependencies = await transaction.harnessDomainDependency.findMany({
      where: { requestId: params.requestId, consumerUnitId: params.unitId },
      orderBy: { producerUnitId: 'asc' },
    });
    if (dependencies.length === 0) return true;

    const producers = await transaction.harnessDomainUnit.findMany({
      where: {
        requestId: params.requestId,
        unitId: {
          in: dependencies.map((dependency) => dependency.producerUnitId),
        },
      },
    });

    const subscriptions = await transaction.harnessDomainSubscription.findMany({
      where: {
        requestId: params.requestId,
        consumerUnitId: params.unitId,
      },
      select: { producerUnitId: true },
    });
    const typedProducerIds = new Set(
      subscriptions.map((subscription) => subscription.producerUnitId),
    );

    const producerById = new Map(
      producers.map((producer) => [producer.unitId, producer]),
    );

    return dependencies.every((dependency) => {
      const producer = producerById.get(dependency.producerUnitId);
      if (!producer || producer.state !== 'done') return false;

      // dependsOn supplies ordering even without a compatible data contract.
      // Only a typed subscription requires its joined output reference.
      if (!typedProducerIds.has(dependency.producerUnitId)) return true;

      return (
        dependency.outputRef !== null &&
        producer.outputRef === dependency.outputRef
      );
    });
  }

  private async lockRun(
    transaction: Prisma.TransactionClient,
    params: EnsureDomainUnitDispatchParams,
  ): Promise<HarnessDomainRun> {
    const locked = await transaction.$queryRaw<HarnessDomainRun[]>`
      SELECT *
      FROM "harness_domain_run"
      WHERE "requestId" = ${params.requestId}
      FOR UPDATE
    `;

    const run = locked[0];

    if (!run || run.rootJobId !== params.rootJobId)
      throw new Error(
        `Harness domain dispatch is stale for producer ${params.unitId}`,
      );

    return run;
  }
}
