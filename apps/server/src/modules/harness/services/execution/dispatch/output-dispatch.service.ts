import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';

import { OutputDispatchJobPayloadSchema } from '../../../jobs/payloads/output-dispatch-job-payload.schema.js';
import { HandoffRepository } from '../../publication/handoff.repository.js';
import { OutboxRepository } from '../../publication/outbox.repository.js';
import { HarnessDomainOutputEnvelopeSchema } from '../../publication/output-envelope.schema.js';
import { DomainRoutingRepository } from '../../runs/routing/domain-routing.repository.js';

import { DomainDependencyJoinService } from './domain-dependency-join.service.js';
import { DomainUnitDispatchService } from './domain-unit-dispatch.service.js';
import type { OutputDispatchResult } from './output-dispatch.service.types.js';

/** Consumes committed output, joins dependencies, and dispatches ready consumers. */
@Injectable()
export class OutputDispatchService {
  constructor(
    private readonly handoffs: HandoffRepository,
    private readonly outbox: OutboxRepository,
    private readonly routing: DomainRoutingRepository,
    private readonly joins: DomainDependencyJoinService,
    private readonly dispatch: DomainUnitDispatchService,
  ) {}

  /** Route one exact-version event without embedding its payload in BullMQ. */
  async execute(job: Job<unknown>): Promise<OutputDispatchResult> {
    const payload = OutputDispatchJobPayloadSchema.parse(job.data);

    const [handoff, committed] = await Promise.all([
      this.handoffs.findHandoff({
        requestId: payload.requestId,
        outputRef: payload.outputRef,
        now: new Date(),
      }),
      this.outbox.findByEventId(payload.eventId),
    ]);

    if (!handoff || !committed)
      throw new Error(
        `Harness domain output is missing or expired for ${payload.eventId}`,
      );

    const envelope = HarnessDomainOutputEnvelopeSchema.parse(
      committed.envelope,
    );

    if (
      committed.requestId !== payload.requestId ||
      committed.rootJobId !== payload.rootJobId ||
      committed.handoffRef !== payload.outputRef ||
      (committed.dispatchJobId !== null &&
        committed.dispatchJobId !== job.id) ||
      handoff.producerUnitId !== payload.producerUnitId ||
      handoff.outputType !== payload.outputType ||
      handoff.schemaVersion !== payload.schemaVersion ||
      envelope.eventId !== payload.eventId ||
      envelope.unitId !== payload.producerUnitId ||
      envelope.outputType !== payload.outputType ||
      envelope.schemaVersion !== payload.schemaVersion ||
      envelope.outputRef !== payload.outputRef
    )
      throw new Error(
        `Harness domain output identity mismatch for ${payload.eventId}`,
      );

    const subscriptions = await this.routing.listActiveSubscriptions({
      requestId: payload.requestId,
      producerUnitId: payload.producerUnitId,
      outputType: payload.outputType,
      schemaVersion: payload.schemaVersion,
    });

    let matched = 0;
    let dispatched = 0;

    for (const subscription of subscriptions) {
      const recorded = await this.joins.record({
        subscription,
        handoff,
        rootJobId: payload.rootJobId,
      });

      if (!recorded) continue;
      matched += 1;

      const result = await this.dispatch.ensureEligible({
        requestId: payload.requestId,
        rootJobId: payload.rootJobId,
        unitId: subscription.consumerUnitId,
        activation: subscription.activation,
      });

      if (result.status === 'dispatched') dispatched += 1;
    }

    return {
      requestId: payload.requestId,
      eventId: payload.eventId,
      outputRef: payload.outputRef,
      matched,
      dispatched,
    };
  }
}
