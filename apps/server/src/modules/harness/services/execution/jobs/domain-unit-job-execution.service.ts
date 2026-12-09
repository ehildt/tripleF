import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';

import { DomainUnitJobPayloadSchema } from '../../../jobs/payloads/domain-unit-job-payload.schema.js';
import { DurableParentContextService } from '../../parent-request/durable-parent-context.service.js';
import { OutputPublicationService } from '../../publication/output-publication.service.js';
import { PublicationRecoveryService } from '../../publication/publication-recovery.service.js';
import { DomainUnitExecutionRepository } from '../../runs/domain-unit-execution.repository.js';
import { RunLifecycleRepository } from '../../runs/run-lifecycle.repository.js';
import { DomainExecutionEventService } from '../domain-execution-event.service.js';
import { DomainUnitExecutionService } from '../domain-unit-execution.service.js';
import {
  type HarnessDomainUnitChildReceipt,
  HarnessDomainUnitChildReceiptSchema,
} from '../durable/domain-unit-child-receipt.schema.js';
import { HarnessDomainUnitExecutionSnapshotSchema } from '../durable/domain-unit-execution-snapshot.schema.js';
import { DurableDomainResultService } from '../durable/durable-domain-result.service.js';
import { createDomainUnitChildReceipt } from '../durable/helpers/create-domain-unit-child-receipt.helper.js';

/** Executes one fenced domain child and returns only its compact durable receipt. */
@Injectable()
export class DomainUnitJobExecutionService {
  constructor(
    private readonly runs: RunLifecycleRepository,
    private readonly executionState: DomainUnitExecutionRepository,
    private readonly parentContext: DurableParentContextService,
    private readonly durableResults: DurableDomainResultService,
    private readonly unitExecution: DomainUnitExecutionService,
    private readonly publication: OutputPublicationService,
    private readonly recovery: PublicationRecoveryService,
    private readonly events: DomainExecutionEventService,
  ) {}

  /** Restore, execute, publish, and relay one unit without parent terminal work. */
  async execute(job: Job<unknown>): Promise<HarnessDomainUnitChildReceipt> {
    const payload = DomainUnitJobPayloadSchema.parse(job.data);
    if (!job.id) throw new Error('Harness domain child requires a job ID');
    const executionAttempt = job.attemptsMade + 1;
    const run = await this.runs.findRun(payload.requestId);

    if (!run || run.rootJobId !== payload.rootJobId)
      throw new Error(
        `Harness domain child is stale for producer ${payload.unitId}`,
      );

    const unit = await this.executionState.begin({
      requestId: payload.requestId,
      rootJobId: payload.rootJobId,
      unitId: payload.unitId,
      childJobId: job.id,
      executionAttempt,
    });

    if (unit.state === 'done') {
      await this.recovery.reconcile('commit');
      return this.restoreReceipt(unit.executionResult, payload);
    }

    const ctx = await this.parentContext.restore({ run });
    const selected = ctx.outputs.selectedPlan.find(
      (candidate) => candidate.id === payload.unitId,
    );

    if (!selected)
      throw new Error(
        `Harness domain child is absent from the plan: ${payload.unitId}`,
      );

    const records = await this.durableResults.restore({ ctx });

    const record = await this.unitExecution.execute({
      parent: ctx,
      unit: selected,
      records,
      onToolEvent: (event) => void this.events.emitTool(ctx, event),
      onChartData: (toolName, data) =>
        void this.events.emitChart(ctx, toolName, data),
    });

    await this.publication.publishUnitCompletion({
      record,
      rootJobId: run.rootJobId,
      attempt: run.attempt,
      executionAttempt,
      sessionId: ctx.sessionId,
      conversationId: ctx.filters.conversationId,
    });

    await this.recovery.reconcile('commit');

    return createDomainUnitChildReceipt({
      requestId: payload.requestId,
      rootJobId: payload.rootJobId,
      record,
    });
  }

  /** Retain only an exhausted current child failure; retries remain active. */
  async onFailed(job: Job<unknown>): Promise<void> {
    const parsed = DomainUnitJobPayloadSchema.safeParse(job.data);
    if (!parsed.success || !job.id) return;
    if (job.attemptsMade < (job.opts.attempts ?? 1)) return;

    await this.executionState.fail({
      requestId: parsed.data.requestId,
      rootJobId: parsed.data.rootJobId,
      unitId: parsed.data.unitId,
      childJobId: job.id,
      executionAttempt: Math.max(1, job.attemptsMade),
      error: (job.failedReason || 'Harness domain child failed').slice(0, 2000),
    });
  }

  private restoreReceipt(
    executionResult: unknown,
    payload: { requestId: string; rootJobId: string },
  ): HarnessDomainUnitChildReceipt {
    const snapshot =
      HarnessDomainUnitExecutionSnapshotSchema.parse(executionResult);

    return HarnessDomainUnitChildReceiptSchema.parse({
      requestId: payload.requestId,
      rootJobId: payload.rootJobId,
      unitId: snapshot.event.unitId,
      eventId: snapshot.event.eventId,
      outputRef: snapshot.event.outputRef,
    });
  }
}
