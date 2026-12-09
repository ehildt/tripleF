import { Injectable } from '@nestjs/common';
import { DomainOutputEventSchema } from '@triplef/agent/schemas';
import { z } from 'zod';

import type { Prisma } from '../../../../generated/prisma/client.js';
import { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';
import {
  HarnessRequestIdSchema,
  HarnessRootJobIdSchema,
} from '../../jobs/job-identity.schema.js';

import { serializeDomainHandoff } from './helpers/serialize-domain-handoff.helper.js';
import { HarnessPublicationRepository } from './harness-publication.repository.js';
import type { CommitHarnessDomainOutputResult } from './harness-publication.repository.types.js';
import { HarnessDomainOutputEnvelopeSchema } from './output-envelope.schema.js';
import type { PublishHarnessDomainOutputParams } from './output-publication.service.types.js';
import { HARNESS_HANDOFF_TTL_MS } from './publication.constant.js';

const PublicationScopeSchema = z.strictObject({
  rootJobId: HarnessRootJobIdSchema,
  sessionId: z.string().trim().min(1).max(255).optional(),
  conversationId: z.string().trim().min(1).max(255).optional(),
});

/** Validates and atomically commits one durable domain-output publication. */
@Injectable()
export class OutputPublicationService {
  constructor(
    private readonly registry: DomainRegistryService,
    private readonly repository: HarnessPublicationRepository,
  ) {}

  /** Validate producer output before any database write, then commit handoff and outbox together. */
  async publish(
    params: PublishHarnessDomainOutputParams,
  ): Promise<CommitHarnessDomainOutputResult> {
    const event = DomainOutputEventSchema.parse(params.event);
    HarnessRequestIdSchema.parse(event.requestId);

    const scope = PublicationScopeSchema.parse({
      rootJobId: params.rootJobId,
      sessionId: params.sessionId,
      conversationId: params.conversationId,
    });

    const definition = this.registry
      .getSnapshot()
      .registrations.find(
        ({ registration }) => registration.definition.domain === event.domain,
      )?.registration.definition;

    const descriptor = definition?.produces.find(
      (candidate) =>
        candidate.dataType === event.outputType &&
        candidate.schemaVersion === event.schemaVersion,
    );

    if (!descriptor)
      throw new Error(
        `No exact output descriptor for ${event.domain}:${event.outputType}:v${event.schemaVersion}`,
      );

    const output = descriptor.schema.parse(params.output);
    const serialized = serializeDomainHandoff(output);
    const now = new Date();

    const envelope = HarnessDomainOutputEnvelopeSchema.parse({
      ...event,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + HARNESS_HANDOFF_TTL_MS).toISOString(),
    });

    return this.repository.commit({
      envelope,
      payload: JSON.parse(serialized) as Prisma.InputJsonValue,
      rootJobId: scope.rootJobId,
      sessionId: scope.sessionId,
      conversationId: scope.conversationId,
    });
  }
}
