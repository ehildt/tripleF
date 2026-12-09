import { Injectable } from '@nestjs/common';
import type {
  DomainUsage,
  VisionResult,
  VisionTask,
} from '@triplef/agent/schemas';

import { PdfVisionTaskService } from '../../../services/documents/pdf-vision/pdf-vision-task.service.js';
import { addDomainUsage } from '../../../services/execution/add-domain-usage.helper.js';
import type { HarnessDomainResult } from '../../../services/execution/domain-result.model.js';
import { createDomainSuccessResult } from '../../registry/create-domain-success-result.helper.js';
import type { DomainWorkerExecutionParams } from '../../registry/domain-worker.model.js';
import { createVisionPdfResult } from '../helpers/create-vision-pdf-result.helper.js';
import { VISION_DOMAIN_DEFINITION } from '../vision.definition.js';

/** Executes deferred sequential PDF-page description and typed result creation. */
@Injectable()
export class VisionPdfExecutionService {
  constructor(private readonly documents: PdfVisionTaskService) {}

  /** Execute one validated single-document PDF task. */
  async execute(
    params: DomainWorkerExecutionParams,
    task: Extract<VisionTask, { operation: 'pdf-page' }>,
  ): Promise<HarnessDomainResult<VisionResult>> {
    let usage: DomainUsage = {};
    const result = await this.documents.describePdfTask({
      task,
      documents: params.ctx.documents,
      sessionId: params.ctx.sessionId,
      conversationId: params.ctx.filters.conversationId,
      requestId: params.ctx.requestId,
      unitId: params.ctx.unitId,
      domain: VISION_DOMAIN_DEFINITION.domain,
      model: params.ctx.model,
      abortSignal: params.ctx.abortSignal,
      onUsage: (pageUsage) => {
        usage = addDomainUsage(usage, pageUsage);
      },
    });

    return createDomainSuccessResult<VisionResult>({
      ctx: params.ctx,
      unit: params.unit,
      definition: VISION_DOMAIN_DEFINITION,
      toolResults: [],
      usage,
      output: createVisionPdfResult({ task, result, usage }),
    });
  }
}
