import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';

import type { HarnessDomainOutbox } from '../../../../generated/prisma/client.js';
import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';
import { OutputDispatchJobPayloadSchema } from '../../jobs/payloads/output-dispatch-job-payload.schema.js';

import { createOutputDispatchJobId } from './helpers/create-output-dispatch-job-id.helper.js';
import { HarnessPublicationRepository } from './harness-publication.repository.js';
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
    private readonly repository: HarnessPublicationRepository,
  ) {}

  /** Relay one bounded batch; uncertain queue outcomes remain recoverable. */
  async relayPending(): Promise<HarnessOutboxRelaySummary> {
    const now = new Date();
    await this.repository.deleteExpired(now);

    const records = await this.repository.listUnpublished(
      HARNESS_OUTBOX_RELAY_BATCH_SIZE,
    );

    const summary: HarnessOutboxRelaySummary = {
      listed: records.length,
      published: 0,
      expired: 0,
      alreadyHandled: 0,
    };

    for (const record of records) await this.relayRecord(record, summary);
    return summary;
  }

  private async relayRecord(
    record: HarnessDomainOutbox,
    summary: HarnessOutboxRelaySummary,
  ): Promise<void> {
    const envelope = HarnessDomainOutputEnvelopeSchema.parse(record.envelope);
    const now = new Date();
    if (Date.parse(envelope.expiresAt) <= now.getTime()) {
      const failed = await this.repository.markFailed({
        eventId: envelope.eventId,
        failedAt: now,
        error: 'Harness domain output expired before publication',
      });
      if (failed) summary.expired += 1;
      else summary.alreadyHandled += 1;
      return;
    }

    const dispatchJobId = createOutputDispatchJobId({
      eventId: envelope.eventId,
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

    const job = await this.queue.add(OUTPUT_DISPATCH_JOB_NAME, payload, {
      jobId: dispatchJobId,
    });

    if (!job || job.id !== dispatchJobId)
      throw new Error(
        `Harness output dispatch could not be queued for event ${envelope.eventId}`,
      );

    const published = await this.repository.markPublished({
      eventId: envelope.eventId,
      dispatchJobId,
      publishedAt: new Date(),
    });

    if (published) summary.published += 1;
    else summary.alreadyHandled += 1;
  }
}
