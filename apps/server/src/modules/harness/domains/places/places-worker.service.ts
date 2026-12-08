import { Injectable } from '@nestjs/common';
import {
  buildPlacesWorkerPrompt,
  formatCurrentTimestamp,
} from '@triplef/agent/prompts';
import type { PlacesResult } from '@triplef/agent/schemas';

import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';
import { ToolSelectionService } from '../../services/tools/tool-selection.service.js';
import { createDomainSuccessResult } from '../registry/create-domain-success-result.helper.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type {
  DomainWorker,
  DomainWorkerExecutionParams,
} from '../registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { mapPlacesResult } from './helpers/map-places-result.helper.js';
import { PLACES_DOMAIN_DEFINITION } from './places.definition.js';

/** Places-owned local-business and business-review worker. */
@Injectable()
export class PlacesWorkerService implements DomainWorker<PlacesResult> {
  readonly definition = PLACES_DOMAIN_DEFINITION;

  constructor(
    private readonly toolSelection: ToolSelectionService,
    private readonly executor: DomainWorkerExecutorService,
  ) {}

  /** Resolve configured places and review providers. */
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

  /** Execute Places and validate compact place/review records. */
  async execute(
    params: DomainWorkerExecutionParams,
  ): Promise<HarnessDomainResult<PlacesResult>> {
    const availability = this.resolveAvailability();
    const execution = await this.executor.execute({
      ...params,
      definition: this.definition,
      enabledToolNames: availability.toolNames,
      prompt: buildPlacesWorkerPrompt({
        task: params.unit.task,
        toolNames: availability.toolNames,
        language: params.ctx.outputs.intent?.language ?? undefined,
        currentTimestamp: formatCurrentTimestamp(),
      }),
    });
    return createDomainSuccessResult<PlacesResult>({
      ctx: params.ctx,
      unit: params.unit,
      definition: this.definition,
      toolResults: execution.toolResults,
      usage: execution.usage,
      output: mapPlacesResult(execution.toolResults),
    });
  }
}
