import { Injectable } from '@nestjs/common';
import { buildDomainWorkerPrompt } from '@triplef/agent/prompts';
import {
  type DomainUsage,
  isImageTaskTemplate,
  type VisionResult,
} from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import { collectToolRequestedVariants } from '../../../helpers/execute/collect-tool-requested-variants.helper.js';
import { addDomainUsage } from '../../../services/execution/add-domain-usage.helper.js';
import type {
  HarnessDomainEffects,
  HarnessDomainResult,
} from '../../../services/execution/domain-result.model.js';
import { createDomainSuccessResult } from '../../registry/create-domain-success-result.helper.js';
import type { DomainWorkerExecutionParams } from '../../registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from '../../registry/domain-worker-executor.service.js';
import { createVisionImageResult } from '../helpers/create-vision-image-result.helper.js';
import { mapVisionProcessedMedia } from '../helpers/map-vision-processed-media.helper.js';
import { ImagePlanExecutionService } from '../image-plan-execution.service.js';
import type { VisionImageTask } from '../image-plan-execution.service.types.js';
import { VISION_DOMAIN_DEFINITION } from '../vision.definition.js';
import { VisionImageResponseService } from '../vision-image-response.service.js';
import { VisionToolProvider } from '../vision-tool.provider.js';

/** Executes image preparation, planning, variant generation, and response composition. */
@Injectable()
export class VisionImageExecutionService {
  constructor(
    private readonly tools: VisionToolProvider,
    private readonly executor: DomainWorkerExecutorService,
    private readonly imagePlans: ImagePlanExecutionService,
    private readonly imageResponses: VisionImageResponseService,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  /** Execute one validated describe, compare, or OCR task. */
  async execute(
    params: DomainWorkerExecutionParams,
    task: VisionImageTask,
  ): Promise<HarnessDomainResult<VisionResult>> {
    let usage: DomainUsage = {};
    const preparation = await this.imagePlans.prepareImages({
      ctx: params.ctx,
      task,
    });

    const planningTools = this.tools.createTools(params.ctx.filters);
    let toolResults: ToolResult[] = [];
    const planningToolNames = Object.keys(planningTools);

    if (planningToolNames.length > 0) {
      const planning = await this.executor.execute({
        ...params,
        definition: VISION_DOMAIN_DEFINITION,
        tools: planningTools,
        prompt: buildDomainWorkerPrompt({
          role: 'VisionAssistant',
          task: task.task,
          toolNames: planningToolNames,
          language: params.ctx.language,
          instructions:
            'Request only enabled preprocessing variants that would materially improve this visual task. Do not analyze the images and do not compose a user response.',
        }),
      });

      toolResults = planning.toolResults;
      usage = addDomainUsage(usage, planning.usage);
    }

    const requestedVariants = collectToolRequestedVariants(
      toolResults,
      preparation.availableVariants,
    );

    const images = await this.imagePlans.generateRequestedVariants({
      ctx: params.ctx,
      preparation,
      toolRequestedVariants: requestedVariants,
    });

    const response = await this.imageResponses.execute({
      ctx: params.ctx,
      task,
      buffers: images.buffers,
    });

    usage = addDomainUsage(usage, response.usage);

    const output = createVisionImageResult({
      response,
      processedMedia: mapVisionProcessedMedia({
        ctx: params.ctx,
        entries: images.processedMeta,
        buildFileUrl: (sessionId, conversationId, hash) =>
          this.objectStorage.buildFileUrl(sessionId, conversationId, hash),
      }),
      usage,
    });

    const terminal =
      params.ctx.responseTemplate !== undefined &&
      isImageTaskTemplate(params.ctx.responseTemplate);

    const effects: HarnessDomainEffects = {
      buffers: images.buffers,
      processedMeta: images.processedMeta,
      ...(terminal
        ? {
            visionContent: response.content,
            visionData: response.data,
          }
        : {}),
    };

    return createDomainSuccessResult<VisionResult>({
      ctx: params.ctx,
      unit: params.unit,
      definition: VISION_DOMAIN_DEFINITION,
      toolResults,
      usage,
      output,
      effects,
    });
  }
}
