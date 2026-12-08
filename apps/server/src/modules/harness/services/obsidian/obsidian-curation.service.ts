import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import { ObsidianStatusService } from '../../../provider-overrides/services/obsidian-status.service.js';
import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import {
  OBSIDIAN_CURATION_MAX_STEPS,
  OBSIDIAN_WRITE_TOOL_NAMES,
} from '../../constants/obsidian-curation.constant.js';
import { buildObsidianCurationMessages } from '../../helpers/execute/build-obsidian-curation-messages.helper.js';
import { getObsidianCurationToolNames } from '../../helpers/execute/get-obsidian-curation-tool-names.helper.js';
import { guardAutonomousObsidianTools } from '../../helpers/execute/guard-autonomous-obsidian-tools.helper.js';
import { parseObsidianClarification } from '../../helpers/execute/parse-obsidian-clarification.helper.js';
import { resolveObsidianConversationFolder } from '../../helpers/execute/resolve-obsidian-conversation-folder.helper.js';
import { resolveObsidianWorkingNote } from '../../helpers/execute/resolve-obsidian-working-note.helper.js';
import { shouldRunObsidianCuration } from '../../helpers/execute/should-run-obsidian-curation.helper.js';
import { wrapToolsWithExecutionEvents } from '../../helpers/execute/wrap-tools-with-execution-events.helper.js';
import type {
  CurateObsidianParams,
  ObsidianCurationResult,
} from '../obsidian/obsidian-curation.service.types.js';
import { ToolModelService } from '../tools/tool-model.service.js';
import { ToolSelectionService } from '../tools/tool-selection.service.js';

/** Runs optional post-research vault curation without failing the normal answer. */
@Injectable()
export class ObsidianCurationService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly providerOverrides: ProviderOverridesService,
    private readonly obsidianStatus: ObsidianStatusService,
    private readonly toolSelectionService: ToolSelectionService,
    private readonly toolModel: ToolModelService,
  ) {}

  /** Curate research into the vault and resolve any explicit working-note change. */
  async curateVault(
    params: CurateObsidianParams,
  ): Promise<ObsidianCurationResult> {
    const { ctx, intent } = params;
    const empty: ObsidianCurationResult = {
      toolResults: [],
      inputTokens: 0,
      outputTokens: 0,
      workingNotePath: resolveObsidianWorkingNote(
        intent.tools,
        params.researchResults,
        ctx.filters.obsidianWorkingNotePath,
      ),
    };

    try {
      const config = this.providerOverrides.getConfig().obsidian;
      if (!config?.enabled || !config.baseUrl || !config.apiKey) return empty;
      const autoSave = ctx.filters.obsidianAutoSave === true;
      if (!shouldRunObsidianCuration(autoSave, intent.tools)) return empty;

      const hasExplicitWrite = OBSIDIAN_WRITE_TOOL_NAMES.some((name) =>
        intent.tools.includes(name),
      );
      if (autoSave && !hasExplicitWrite) {
        const status = await this.obsidianStatus.check();
        if (status.state !== 'ready') {
          this.logger.warn(ObsidianCurationService.name, {
            msg: 'Autonomous Obsidian curation skipped',
            requestId: ctx.requestId,
            step: 'obsidian',
            state: status.state,
          });
          return empty;
        }
      }

      const selected = this.toolSelectionService.selectToolsByName(
        getObsidianCurationToolNames(autoSave, intent.tools),
        undefined,
        undefined,
        undefined,
        intent.language ?? undefined,
      );
      const tools = wrapToolsWithExecutionEvents(
        guardAutonomousObsidianTools(selected, {
          autoSave,
          intentTools: intent.tools,
          workingNotePath: ctx.filters.obsidianWorkingNotePath,
          conversationFolder: ctx.filters.obsidianConversationFolder,
          defaultFolder: config.vaultFolder,
        }),
        params.onToolEvent,
      );
      if (Object.keys(tools).length === 0) return empty;

      const messages = buildObsidianCurationMessages({
        messages: ctx.request.messages,
        intent,
        toolResults: params.researchResults,
        autoSave,
        workingNotePath: ctx.filters.obsidianWorkingNotePath,
        defaultFolder: config.vaultFolder,
        conversationId: ctx.filters.conversationId,
        conversationFolder: ctx.filters.obsidianConversationFolder,
      });
      const result = await this.toolModel.generateWithTools({
        ctx,
        tools,
        messages,
        maxSteps: OBSIDIAN_CURATION_MAX_STEPS,
        hasMandatoryTools: hasExplicitWrite,
        logStep: 'obsidian',
      });
      return {
        toolResults: result.toolResults,
        inputTokens: result.usage?.inputTokens ?? 0,
        outputTokens: result.usage?.outputTokens ?? 0,
        clarification: parseObsidianClarification(
          result.text,
          result.toolResults.length,
        ),
        workingNotePath: resolveObsidianWorkingNote(
          intent.tools,
          [...params.researchResults, ...result.toolResults],
          ctx.filters.obsidianWorkingNotePath,
        ),
        conversationFolder: resolveObsidianConversationFolder({
          toolResults: result.toolResults,
          currentFolder: ctx.filters.obsidianConversationFolder,
          defaultFolder: config.vaultFolder,
          conversationId: ctx.filters.conversationId,
        }),
      };
    } catch (error) {
      this.logger.warn(ObsidianCurationService.name, {
        msg: 'Obsidian curation failed; continuing with the normal response',
        requestId: ctx.requestId,
        step: 'obsidian',
        err: error instanceof Error ? error : new Error(String(error)),
        errorType: error instanceof Error ? error.name : 'UnknownError',
      });
      return empty;
    }
  }
}
