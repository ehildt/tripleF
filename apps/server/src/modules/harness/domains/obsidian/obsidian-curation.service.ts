import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { UnrecoverableError } from 'bullmq';

import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { buildObsidianCurationMessages } from './helpers/build-obsidian-curation-messages.helper.js';
import { getObsidianCurationToolNames } from './helpers/get-obsidian-curation-tool-names.helper.js';
import { guardAutonomousObsidianTools } from './helpers/guard-autonomous-obsidian-tools.helper.js';
import { parseObsidianClarification } from './helpers/parse-obsidian-clarification.helper.js';
import { resolveObsidianConversationFolder } from './helpers/resolve-obsidian-conversation-folder.helper.js';
import { resolveObsidianWorkingNote } from './helpers/resolve-obsidian-working-note.helper.js';
import { OBSIDIAN_DOMAIN_DEFINITION } from './obsidian.definition.js';
import { ObsidianContextBudgetError } from './obsidian-context-budget.error.js';
import type {
  CurateObsidianParams,
  ObsidianCurationResult,
} from './obsidian-curation.service.types.js';
import { ObsidianToolProvider } from './obsidian-tool.provider.js';

/** Executes typed vault units while preserving destination and side-effect guards. */
@Injectable()
export class ObsidianCurationService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly providerOverrides: ProviderOverridesService,
    private readonly toolProvider: ObsidianToolProvider,
    private readonly executor: DomainWorkerExecutorService,
  ) {}

  /** Execute only operation categories granted by the unit's validated typed input. */
  async curateVault(
    params: CurateObsidianParams,
  ): Promise<ObsidianCurationResult> {
    const { ctx, unit, task } = params;
    const config = this.providerOverrides.getConfig().obsidian;

    if (!config?.enabled || !config.baseUrl || !config.apiKey)
      throw new Error('Obsidian integration is unavailable');

    const autoSave = ctx.filters.obsidianAutoSave === true;
    const grantedToolNames = getObsidianCurationToolNames(task.operations);
    const selected = this.toolProvider.createOperationTools(
      ctx,
      task.operations,
    );

    const tools = guardAutonomousObsidianTools(selected, {
      autoSave,
      explicitToolNames:
        unit.activation === 'classifier' ? grantedToolNames : [],
      workingNotePath: ctx.filters.obsidianWorkingNotePath,
      conversationFolder: ctx.filters.obsidianConversationFolder,
      defaultFolder: config.vaultFolder,
    });

    if (Object.keys(tools).length === 0)
      throw new Error('Obsidian unit has no executable granted tools');

    let messages: ReturnType<typeof buildObsidianCurationMessages>;
    try {
      messages = buildObsidianCurationMessages({
        messages: ctx.request.messages,
        task: unit.task,
        inputs: ctx.inputs,
        autoSave,
        workingNotePath: ctx.filters.obsidianWorkingNotePath,
        defaultFolder: config.vaultFolder,
        conversationId: ctx.filters.conversationId,
        conversationFolder: ctx.filters.obsidianConversationFolder,
      });
    } catch (error) {
      if (error instanceof ObsidianContextBudgetError)
        throw new UnrecoverableError(error.message);
      throw error;
    }

    const result = await this.executor.execute({
      ctx,
      unit,
      definition: OBSIDIAN_DOMAIN_DEFINITION,
      tools,
      messages,
      onToolEvent: params.onToolEvent,
    });

    this.logger.info(ObsidianCurationService.name, {
      msg: 'Obsidian unit executed',
      requestId: ctx.requestId,
      unitId: ctx.unitId,
      domain: ctx.domain,
      step: 'obsidian',
      operations: task.operations,
      toolCount: result.toolResults.length,
    });

    return {
      toolResults: result.toolResults,
      inputTokens: result.usage.inputTokens ?? 0,
      outputTokens: result.usage.outputTokens ?? 0,
      clarification: parseObsidianClarification(
        result.text,
        result.toolResults.length,
      ),
      workingNotePath: resolveObsidianWorkingNote(
        grantedToolNames,
        result.toolResults,
        ctx.filters.obsidianWorkingNotePath,
      ),
      conversationFolder: resolveObsidianConversationFolder({
        toolResults: result.toolResults,
        currentFolder: ctx.filters.obsidianConversationFolder,
        defaultFolder: config.vaultFolder,
        conversationId: ctx.filters.conversationId,
      }),
    };
  }
}
