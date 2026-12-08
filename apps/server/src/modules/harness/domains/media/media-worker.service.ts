import { Injectable } from '@nestjs/common';
import {
  buildMediaWorkerPrompt,
  formatCurrentTimestamp,
} from '@triplef/agent/prompts';
import type { MediaResult } from '@triplef/agent/schemas';

import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';
import { ToolSelectionService } from '../../services/tools/tool-selection.service.js';
import { createDomainSuccessResult } from '../registry/create-domain-success-result.helper.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type {
  DomainWorker,
  DomainWorkerExecutionParams,
} from '../registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { mapMediaResult } from './helpers/map-media-result.helper.js';
import { MEDIA_DOMAIN_DEFINITION } from './media.definition.js';

/** Media-owned image/video/YouTube discovery worker. */
@Injectable()
export class MediaWorkerService implements DomainWorker<MediaResult> {
  readonly definition = MEDIA_DOMAIN_DEFINITION;

  constructor(
    private readonly toolSelection: ToolSelectionService,
    private readonly executor: DomainWorkerExecutorService,
  ) {}

  /** Resolve image and video providers without inheriting research tools. */
  resolveAvailability(): DomainAvailability {
    const tools = this.toolSelection.getDefaultTools();
    const toolNames = (this.definition.tools ?? []).filter((toolName) =>
      Boolean(tools[toolName]),
    );

    return {
      enabled: toolNames.length > 0,
      toolNames,
      ...(toolNames.length === 0
        ? { reason: 'missing-credentials' as const }
        : {}),
    };
  }

  /** Execute the Media model loop and map its bounded candidate pools. */
  async execute(
    params: DomainWorkerExecutionParams,
  ): Promise<HarnessDomainResult<MediaResult>> {
    const availability = this.resolveAvailability();
    const execution = await this.executor.execute({
      ...params,
      definition: this.definition,
      enabledToolNames: availability.toolNames,
      prompt: buildMediaWorkerPrompt({
        task: params.unit.task,
        toolNames: availability.toolNames,
        language: params.ctx.outputs.intent?.language ?? undefined,
        currentTimestamp: formatCurrentTimestamp(),
      }),
    });
    return createDomainSuccessResult<MediaResult>({
      ctx: params.ctx,
      unit: params.unit,
      definition: this.definition,
      toolResults: execution.toolResults,
      usage: execution.usage,
      output: mapMediaResult(execution.toolResults),
    });
  }
}
