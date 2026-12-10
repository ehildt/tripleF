import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { ErrorCode, Queue } from 'bullmq';

import type { HarnessDomainOutbox } from '../../../../generated/prisma/client.js';
import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';
import { OutputDispatchJobPayloadSchema } from '../../jobs/payloads/output-dispatch-job-payload.schema.js';
import { DomainRoutingRepository } from '../runs/routing/domain-routing.repository.js';

import { createOutputDispatchJobId } from './helpers/create-output-dispatch-job-id.helper.js';
import { HandoffRepository } from './handoff.repository.js';
import { OutboxRepository } from './outbox.repository.js';
import type { HarnessOutboxRelaySummary } from './outbox-relay.service.types.js';
import { HarnessDomainOutputEnvelopeSchema } from './output-envelope.schema.js';
import {
  HARNESS_OUTBOX_RELAY_BATCH_SIZE,
  OUTPUT_DISPATCH_JOB_NAME,
} from './publication.constant.js';

/** Publishes committed reference-only output commands without owning consumers. */
@Injectable()
export class OutboxRelayService {
  constructor(
    @InjectQueue(HARNESS_QUEUE) private readonly queue: Queue,
    private readonly handoffs: HandoffRepository,
    private readonly outbox: OutboxRepository,
    private readonly routing: DomainRoutingRepository,
  ) {}

  /** Drain bounded committed batches; uncertain queue outcomes remain recoverable. */
  async relayPending(): Promise<HarnessOutboxRelaySummary> {
    const summary: HarnessOutboxRelaySummary = {
      listed: 0,
      published: 0,
      expired: 0,
      invalid: 0,
      alreadyHandled: 0,
    };

    const retryGenerations = new Set<string>();

    while (true) {
      await this.handoffs.deleteExpired(new Date());

      const records = await this.outbox.listUnpublished(
        HARNESS_OUTBOX_RELAY_BATCH_SIZE,
      );

      const pending = records.filter(
        (record) =>
          !retryGenerations.has(
            JSON.stringify([record.eventId, record.rootJobId]),
          ),
      );

      if (pending.length === 0) return summary;

      summary.listed += pending.length;
      const retryCount = retryGenerations.size;

      for (const record of pending) {
        const alreadyHandled = summary.alreadyHandled;
        await this.relayRecord(record, summary);

        if (summary.alreadyHandled > alreadyHandled)
          retryGenerations.add(
            JSON.stringify([record.eventId, record.rootJobId]),
          );
      }

      if (
        records.length === HARNESS_OUTBOX_RELAY_BATCH_SIZE ||
        retryGenerations.size > retryCount
      )
        continue;
      return summary;
    }
  }

  private async relayRecord(
    record: HarnessDomainOutbox,
    summary: HarnessOutboxRelaySummary,
  ): Promise<void> {
    const parsed = HarnessDomainOutputEnvelopeSchema.safeParse(record.envelope);

    if (!parsed.success) {
      const failed = await this.outbox.markFailed({
        eventId: record.eventId,
        rootJobId: record.rootJobId,
        failedAt: new Date(),
        error: 'Harness domain output envelope is invalid',
      });

      if (failed) summary.invalid += 1;
      else summary.alreadyHandled += 1;
      return;
    }

    const envelope = parsed.data;
    const now = new Date();

    if (Date.parse(envelope.expiresAt) <= now.getTime()) {
      const failed = await this.outbox.markFailed({
        eventId: envelope.eventId,
        rootJobId: record.rootJobId,
        failedAt: now,
        error: 'Harness domain output expired before publication',
      });

      if (failed) summary.expired += 1;
      else summary.alreadyHandled += 1;
      return;
    }

    const dispatchJobId = createOutputDispatchJobId({
      eventId: envelope.eventId,
      rootJobId: record.rootJobId,
    });

    const payload = OutputDispatchJobPayloadSchema.parse({
      kind: 'output-dispatch',
      requestId: envelope.requestId,
      rootJobId: record.rootJobId,
      eventId: envelope.eventId,
      producerUnitId: envelope.unitId,
      outputType: envelope.outputType,
      schemaVersion: envelope.schemaVersion,
      outputRef: envelope.outputRef,
    });

    const dependencies = await this.routing.listDependenciesByProducer(
      envelope.requestId,
      envelope.unitId,
    );

    const hasRequiredConsumers = dependencies.some(
      (dependency) => dependency.required,
    );

    const job = await this.queue
      .add(OUTPUT_DISPATCH_JOB_NAME, payload, {
        jobId: dispatchJobId,
        ...(hasRequiredConsumers
          ? {
              parent: {
                id: record.rootJobId,
                queue: this.queue.qualifiedName,
              },
              continueParentOnFailure: true,
            }
          : {}),
      })
      .catch((error: unknown) => {
        if (
          !hasRequiredConsumers ||
          (error as { code?: unknown } | null)?.code !==
            ErrorCode.ParentJobNotExist
        )
          throw error;

        // A completed parent can be evicted before recovery drains its output.
        // Parent recovery owns a missing running root; delivery remains fenced.
        return this.queue.add(OUTPUT_DISPATCH_JOB_NAME, payload, {
          jobId: dispatchJobId,
        });
      });

    if (!job || job.id !== dispatchJobId)
      throw new Error(
        `Harness output dispatch could not be queued for event ${envelope.eventId}`,
      );

    const published = await this.outbox.markPublished({
      eventId: envelope.eventId,
      rootJobId: record.rootJobId,
      dispatchJobId,
      publishedAt: new Date(),
    });

    if (published) summary.published += 1;
    else summary.alreadyHandled += 1;
  }
}
