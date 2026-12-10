import { Injectable } from '@nestjs/common';

import type {
  HarnessDomainDependency,
  HarnessDomainSubscription,
} from '../../../../../generated/prisma/client.js';
import { RunPrismaService } from '../persistence/run-prisma.service.js';

import type { ListActiveHarnessSubscriptionsParams } from './domain-routing.repository.types.js';

/** Owns producer-scoped dependency and active subscription routing reads. */
@Injectable()
export class DomainRoutingRepository {
  constructor(private readonly persistence: RunPrismaService) {}

  /** Query normalized consumers for one producer without loading the run. */
  async listDependenciesByProducer(
    requestId: string,
    producerUnitId: string,
  ): Promise<HarnessDomainDependency[]> {
    return this.persistence.client.harnessDomainDependency.findMany({
      where: { requestId, producerUnitId },
      orderBy: { consumerUnitId: 'asc' },
    });
  }

  /** Load only active exact-version subscriptions for output dispatch. */
  async listActiveSubscriptions(
    params: ListActiveHarnessSubscriptionsParams,
  ): Promise<HarnessDomainSubscription[]> {
    return this.persistence.client.harnessDomainSubscription.findMany({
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
