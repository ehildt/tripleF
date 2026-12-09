import { isDeepStrictEqual } from 'node:util';

import { Injectable } from '@nestjs/common';
import { DomainOutputEventSchema } from '@triplef/agent/schemas';

import {
  type HarnessDomainUnitExecutionSnapshot,
  HarnessDomainUnitExecutionSnapshotSchema,
} from '../execution/durable/domain-unit-execution-snapshot.schema.js';

import { DomainUnitCompletionRepository } from './domain-unit-completion.repository.js';
import type { CompleteDomainUnitParams } from './domain-unit-completion.repository.types.js';
import { OutputCommitService } from './output-commit.service.js';
import { PublicationPrismaService } from './publication-prisma.service.js';
import type {
  CommitHarnessDomainUnitCompletionParams,
  CommitHarnessDomainUnitCompletionResult,
} from './unit-completion.service.types.js';

/** Atomically publishes one result and completes its current-run producer unit. */
@Injectable()
export class UnitCompletionService {
  constructor(
    private readonly persistence: PublicationPrismaService,
    private readonly outputs: OutputCommitService,
    private readonly units: DomainUnitCompletionRepository,
  ) {}

  /** Commit a new completion or acknowledge an identical current-run replay. */
  async commit(
    params: CommitHarnessDomainUnitCompletionParams,
  ): Promise<CommitHarnessDomainUnitCompletionResult> {
    if (!Number.isInteger(params.attempt) || params.attempt < 1)
      throw new Error('Harness unit completion attempt must be positive');

    if (
      !Number.isInteger(params.executionAttempt) ||
      params.executionAttempt < 1
    )
      throw new Error('Harness child execution attempt must be positive');

    const snapshot = HarnessDomainUnitExecutionSnapshotSchema.parse(
      params.snapshot,
    );

    this.assertMatchingSnapshot(snapshot, params);

    return this.persistence.transaction(async (transaction) => {
      const existingUnit = await this.units.find(transaction, {
        requestId: params.envelope.requestId,
        unitId: params.envelope.unitId,
      });

      if (!existingUnit)
        throw new Error(
          `Harness domain unit completion target is missing for ${params.envelope.unitId}`,
        );

      if (
        existingUnit.state !== 'done' &&
        existingUnit.state !== 'queued' &&
        existingUnit.state !== 'running'
      )
        throw new Error(
          `Harness domain unit completion is not active for ${params.envelope.unitId}`,
        );

      const completion: CompleteDomainUnitParams = {
        requestId: params.envelope.requestId,
        unitId: params.envelope.unitId,
        domain: params.envelope.domain,
        required: existingUnit.required,
        outputRef: params.envelope.outputRef,
        rootJobId: params.rootJobId,
        attempt: params.attempt,
        executionAttempt: params.executionAttempt,
        snapshot,
      };

      if (existingUnit.state === 'done') {
        await this.units.assertCurrentRun(transaction, completion);

        const committed = await this.outputs.readMatchingIn(
          transaction,
          params,
        );

        if (!committed)
          throw new Error(
            `Harness domain unit completion replay is incomplete for ${params.envelope.unitId}`,
          );

        this.units.assertCompleted(existingUnit, completion);
        return { ...committed, unit: existingUnit };
      }

      const committed = await this.outputs.commitIn(transaction, params);
      const unit = await this.units.completeActive(transaction, completion);
      return { ...committed, unit };
    });
  }

  private assertMatchingSnapshot(
    snapshot: HarnessDomainUnitExecutionSnapshot,
    params: CommitHarnessDomainUnitCompletionParams,
  ): void {
    const event = DomainOutputEventSchema.parse(snapshot.event);

    const expectedEvent = {
      eventId: params.envelope.eventId,
      requestId: params.envelope.requestId,
      unitId: params.envelope.unitId,
      domain: params.envelope.domain,
      outputType: params.envelope.outputType,
      schemaVersion: params.envelope.schemaVersion,
      outputRef: params.envelope.outputRef,
      occurredAt: params.envelope.occurredAt,
    };

    if (
      !isDeepStrictEqual(event, expectedEvent) ||
      !isDeepStrictEqual(snapshot.result.output, params.payload)
    )
      throw new Error(
        `Harness domain execution snapshot conflicts with event ${params.envelope.eventId}`,
      );
  }
}
