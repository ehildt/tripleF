import { Injectable } from '@nestjs/common';
import {
  type VisionResult,
  VisionTaskDataDescriptor,
  VisionTaskSchema,
} from '@triplef/agent/schemas';

import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';
import type {
  DomainAvailability,
  DomainAvailabilityRequest,
} from '../registry/domain-availability.model.js';
import type {
  DomainWorker,
  DomainWorkerExecutionParams,
} from '../registry/domain-worker.model.js';

import { VisionImageExecutionService } from './execution/vision-image-execution.service.js';
import { VisionPdfExecutionService } from './execution/vision-pdf-execution.service.js';
import { VISION_DOMAIN_DEFINITION } from './vision.definition.js';
import { VisionToolProvider } from './vision-tool.provider.js';

/** Validates and dispatches typed Vision work to the owning execution lane. */
@Injectable()
export class VisionWorkerService implements DomainWorker<VisionResult> {
  readonly definition = VISION_DOMAIN_DEFINITION;

  constructor(
    private readonly tools: VisionToolProvider,
    private readonly imageExecution: VisionImageExecutionService,
    private readonly pdfExecution: VisionPdfExecutionService,
  ) {}

  /** Vision is advertised only for a capable model with actual visual work. */
  resolveAvailability(request?: DomainAvailabilityRequest): DomainAvailability {
    const enabled =
      request?.visionAvailable === true && request.hasAttachments === true;
    return {
      enabled,
      toolNames: this.tools.getAvailableToolNames(request?.filters),
      ...(enabled ? {} : { reason: 'disabled' as const }),
    };
  }

  /** Execute one typed image or single-document PDF unit. */
  async execute(
    params: DomainWorkerExecutionParams,
  ): Promise<HarnessDomainResult<VisionResult>> {
    if (
      params.ctx.input?.dataType !== VisionTaskDataDescriptor.dataType ||
      params.ctx.input.schemaVersion !== VisionTaskDataDescriptor.schemaVersion
    )
      throw new Error('Vision execution requires vision.task v1 input');

    const task = VisionTaskSchema.parse(params.ctx.input.data);
    return task.operation === 'pdf-page'
      ? this.pdfExecution.execute(params, task)
      : this.imageExecution.execute(params, task);
  }
}
