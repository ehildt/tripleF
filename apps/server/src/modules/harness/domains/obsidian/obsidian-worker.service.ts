import { Injectable } from '@nestjs/common';
import {
  type ObsidianResult,
  ObsidianTaskDataDescriptor,
  ObsidianTaskSchema,
} from '@triplef/agent/schemas';

import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';
import { createDomainSuccessResult } from '../registry/create-domain-success-result.helper.js';
import type {
  DomainAvailability,
  DomainAvailabilityRequest,
} from '../registry/domain-availability.model.js';
import type {
  DomainWorker,
  DomainWorkerExecutionParams,
} from '../registry/domain-worker.model.js';

import { mapObsidianResult } from './helpers/map-obsidian-result.helper.js';
import { OBSIDIAN_DOMAIN_DEFINITION } from './obsidian.definition.js';
import { ObsidianCurationService } from './obsidian-curation.service.js';
import { ObsidianToolProvider } from './obsidian-tool.provider.js';

/** Executes explicit, operation-gated Obsidian units with typed outcomes. */
@Injectable()
export class ObsidianWorkerService implements DomainWorker<ObsidianResult> {
  readonly definition = OBSIDIAN_DOMAIN_DEFINITION;

  constructor(
    private readonly tools: ObsidianToolProvider,
    private readonly curation: ObsidianCurationService,
  ) {}

  /** Explicit vault work and reactive auto-save retain independent enablement gates. */
  resolveAvailability(request?: DomainAvailabilityRequest): DomainAvailability {
    const toolNames = this.tools.getAvailableToolNames();
    const enabled = toolNames.length > 0;
    return {
      enabled,
      subscriptionEnabled:
        enabled && request?.filters?.obsidianAutoSave === true,
      toolNames,
      ...(enabled ? {} : { reason: 'missing-credentials' as const }),
    };
  }

  /** Execute one typed Obsidian task and expose only confirmed vault outcomes. */
  async execute(
    params: DomainWorkerExecutionParams,
  ): Promise<HarnessDomainResult<ObsidianResult>> {
    if (
      params.ctx.input?.dataType !== ObsidianTaskDataDescriptor.dataType ||
      params.ctx.input.schemaVersion !==
        ObsidianTaskDataDescriptor.schemaVersion
    )
      throw new Error('Obsidian execution requires obsidian.task v1 input');

    const task = ObsidianTaskSchema.parse(params.ctx.input.data);
    const result = await this.curation.curateVault({
      ctx: params.ctx,
      unit: params.unit,
      task,
      onToolEvent: params.onToolEvent,
    });

    const output = mapObsidianResult(result);

    return createDomainSuccessResult<ObsidianResult>({
      ctx: params.ctx,
      unit: params.unit,
      definition: this.definition,
      toolResults: result.toolResults,
      usage: {
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
      },
      output,
      effects: {
        ...(result.workingNotePath !== undefined
          ? { obsidianWorkingNotePath: result.workingNotePath }
          : {}),
        ...(result.conversationFolder
          ? { obsidianConversationFolder: result.conversationFolder }
          : {}),
        ...(result.clarification
          ? { obsidianClarification: result.clarification }
          : {}),
      },
    });
  }
}
