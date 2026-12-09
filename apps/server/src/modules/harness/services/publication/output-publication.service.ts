import { Injectable } from '@nestjs/common';
import {
  type DomainOutputEvent,
  DomainOutputEventSchema,
} from '@triplef/agent/schemas';
import { z } from 'zod';

import type { Prisma } from '../../../../generated/prisma/client.js';
import { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';
import {
  HarnessRequestIdSchema,
  HarnessRootJobIdSchema,
} from '../../jobs/job-identity.schema.js';
import { createDomainUnitExecutionSnapshot } from '../execution/durable/helpers/create-domain-unit-execution-snapshot.helper.js';

import { serializeDomainHandoff } from './helpers/serialize-domain-handoff.helper.js';
import { OutputCommitService } from './output-commit.service.js';
import type {
  CommitHarnessDomainOutputParams,
  CommitHarnessDomainOutputResult,
} from './output-commit.service.types.js';
import { HarnessDomainOutputEnvelopeSchema } from './output-envelope.schema.js';
import type {
  PublishHarnessDomainOutputParams,
  PublishHarnessDomainUnitCompletionParams,
} from './output-publication.service.types.js';
import { HARNESS_HANDOFF_TTL_MS } from './publication.constant.js';
import { UnitCompletionService } from './unit-completion.service.js';
import type { CommitHarnessDomainUnitCompletionResult } from './unit-completion.service.types.js';

const PublicationScopeSchema = z.strictObject({
  rootJobId: HarnessRootJobIdSchema,
  sessionId: z.string().trim().min(1).max(255).optional(),
  conversationId: z.string().trim().min(1).max(255).optional(),
});

const UnitCompletionScopeSchema = PublicationScopeSchema.extend({
  attempt: z.int().min(1),
  executionAttempt: z.int().min(1),
});

type PublicationScope = z.infer<typeof PublicationScopeSchema>;

/** Validates and atomically commits one durable domain-output publication. */
@Injectable()
export class OutputPublicationService {
  constructor(
    private readonly registry: DomainRegistryService,
    private readonly outputs: OutputCommitService,
    private readonly completions: UnitCompletionService,
  ) {}

  /** Validate producer output before any database write, then commit handoff and outbox together. */
  async publish(
    params: PublishHarnessDomainOutputParams,
  ): Promise<CommitHarnessDomainOutputResult> {
    return this.outputs.commit(
      this.prepare(params.event, params.output, params),
    );
  }

  /** Commit one internal execution snapshot and producer completion atomically. */
  async publishUnitCompletion(
    params: PublishHarnessDomainUnitCompletionParams,
  ): Promise<CommitHarnessDomainUnitCompletionResult> {
    const scope = UnitCompletionScopeSchema.parse({
      rootJobId: params.rootJobId,
      attempt: params.attempt,
      executionAttempt: params.executionAttempt,
      sessionId: params.sessionId,
      conversationId: params.conversationId,
    });

    const snapshot = createDomainUnitExecutionSnapshot(params.record);

    const prepared = this.prepare(
      params.record.event,
      params.record.result.output,
      scope,
    );

    return this.completions.commit({
      ...prepared,
      attempt: scope.attempt,
      executionAttempt: scope.executionAttempt,
      snapshot,
    });
  }

  private prepare(
    eventInput: DomainOutputEvent,
    outputInput: unknown,
    scopeInput: PublicationScope,
  ): CommitHarnessDomainOutputParams {
    const event = DomainOutputEventSchema.parse(eventInput);
    HarnessRequestIdSchema.parse(event.requestId);

    const scope = PublicationScopeSchema.parse({
      rootJobId: scopeInput.rootJobId,
      sessionId: scopeInput.sessionId,
      conversationId: scopeInput.conversationId,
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

    const output = descriptor.schema.parse(outputInput);
    const serialized = serializeDomainHandoff(output);
    const now = new Date();

    const envelope = HarnessDomainOutputEnvelopeSchema.parse({
      ...event,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + HARNESS_HANDOFF_TTL_MS).toISOString(),
    });

    return {
      envelope,
      payload: JSON.parse(serialized) as Prisma.InputJsonValue,
      rootJobId: scope.rootJobId,
      sessionId: scope.sessionId,
      conversationId: scope.conversationId,
    };
  }
}
