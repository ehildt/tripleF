import { Injectable } from '@nestjs/common';

import {
  type HarnessDomainRun,
  Prisma,
} from '../../../../../generated/prisma/client.js';
import { RunPrismaService } from '../../runs/persistence/run-prisma.service.js';

import type { RecordDomainDependencyParams } from './domain-dependency-join.service.types.js';

/** Records validated producer references without overwriting a conflicting join. */
@Injectable()
export class DomainDependencyJoinService {
  constructor(private readonly persistence: RunPrismaService) {}

  /** Persist one output reference before the consumer can be claimed. */
  async record(params: RecordDomainDependencyParams): Promise<boolean> {
    const { subscription, handoff } = params;
    return this.persistence.transaction(async (transaction) => {
      const run = await this.lockRun(transaction, subscription.requestId);

      if (run.rootJobId !== params.rootJobId)
        throw new Error(
          `Harness domain dependency join is stale for ${subscription.consumerUnitId}`,
        );

      const consumer = await transaction.harnessDomainUnit.findUnique({
        where: {
          requestId_unitId: {
            requestId: subscription.requestId,
            unitId: subscription.consumerUnitId,
          },
        },
      });

      if (!consumer)
        throw new Error(
          `Harness domain consumer is missing for ${subscription.consumerUnitId}`,
        );

      if (consumer.activation !== subscription.activation)
        throw new Error(
          `Harness domain consumer activation mismatch for ${consumer.unitId}`,
        );

      if (consumer.required && run.status !== 'running') return false;

      if (
        !consumer.required &&
        run.status !== 'running' &&
        run.status !== 'completed'
      )
        return false;

      if (!subscription.active)
        throw new Error(
          `Harness domain subscription is inactive: ${subscription.subscriptionId}`,
        );

      if (
        subscription.consumerUnitId === subscription.producerUnitId ||
        subscription.outputType !== handoff.outputType ||
        subscription.schemaVersion !== handoff.schemaVersion
      )
        throw new Error(
          `Harness domain subscription is incompatible: ${subscription.subscriptionId}`,
        );

      const producer = await transaction.harnessDomainUnit.findUnique({
        where: {
          requestId_unitId: {
            requestId: subscription.requestId,
            unitId: subscription.producerUnitId,
          },
        },
      });

      if (
        !producer ||
        producer.state !== 'done' ||
        producer.outputRef !== handoff.outputRef ||
        handoff.requestId !== subscription.requestId ||
        handoff.producerUnitId !== subscription.producerUnitId
      )
        throw new Error(
          `Harness domain producer has not completed for ${subscription.producerUnitId}`,
        );

      const dependency = await transaction.harnessDomainDependency.findUnique({
        where: {
          requestId_producerUnitId_consumerUnitId: {
            requestId: subscription.requestId,
            producerUnitId: subscription.producerUnitId,
            consumerUnitId: subscription.consumerUnitId,
          },
        },
      });

      if (!dependency)
        throw new Error(
          `Harness domain dependency is missing for ${subscription.consumerUnitId}`,
        );

      if (
        dependency.outputRef !== null &&
        dependency.outputRef !== handoff.outputRef
      )
        throw new Error(
          `Harness domain dependency conflicts for ${subscription.consumerUnitId}`,
        );

      if (dependency.outputRef === null) {
        await transaction.harnessDomainDependency.update({
          where: {
            requestId_producerUnitId_consumerUnitId: {
              requestId: subscription.requestId,
              producerUnitId: subscription.producerUnitId,
              consumerUnitId: subscription.consumerUnitId,
            },
          },
          data: { outputRef: handoff.outputRef },
        });
      }

      return true;
    });
  }

  private async lockRun(
    transaction: Prisma.TransactionClient,
    requestId: string,
  ): Promise<HarnessDomainRun> {
    const locked = await transaction.$queryRaw<HarnessDomainRun[]>`
      SELECT *
      FROM "harness_domain_run"
      WHERE "requestId" = ${requestId}
      FOR UPDATE
    `;
    const run = locked[0];
    if (!run)
      throw new Error(`Harness domain run is missing for request ${requestId}`);
    return run;
  }
}
