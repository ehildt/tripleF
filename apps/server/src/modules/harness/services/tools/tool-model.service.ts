import { Injectable } from '@nestjs/common';
import type { GenerateWithToolsResult } from '@triplef/ai-sdk';
import { AiSdkService } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';
import { ToolChoiceViolationError } from 'ai';

import { OllamaConfigService } from '../../../ollama/configs/ollama-config.service.js';
import { buildProviderOptions } from '../../../ollama/helpers/provider-options.helper.js';
import type { ToolModelCallParams } from '../tools/tool-model.service.types.js';

/** Executes bounded tool-model calls with the harness's provider semantics. */
@Injectable()
export class ToolModelService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly aiSdkService: AiSdkService,
    private readonly ollamaConfigService: OllamaConfigService,
  ) {}

  /** Generate with tools, tolerating only a declined required initial call. */
  async generateWithTools(
    params: ToolModelCallParams,
  ): Promise<GenerateWithToolsResult> {
    const { ctx } = params;
    try {
      return await this.aiSdkService.generateWithTools({
        model: ctx.model,
        messages: params.messages,
        providerOptions: buildProviderOptions({
          keepAlive: this.ollamaConfigService.config.keepAlive,
          numCtx: ctx.request.options?.num_ctx,
          think: ctx.request.think,
        }),
        tools: params.tools,
        abortSignal: ctx.abortSignal,
        maxSteps: params.maxSteps,
        ...(params.activeTools ? { activeTools: params.activeTools } : {}),
        ...(params.toolCallConcurrency === undefined
          ? {}
          : { toolCallConcurrency: params.toolCallConcurrency }),
        ...(params.hasMandatoryTools ? {} : { toolChoice: 'auto' as const }),
      });
    } catch (error) {
      if (ToolChoiceViolationError.isInstance(error)) {
        this.logger.warn(ToolModelService.name, {
          msg: 'Model declined a required tool call — continuing without tool results',
          requestId: ctx.requestId,
          step: params.logStep,
          model: ctx.model,
          err: error,
        });
        return { text: '', toolResults: [], usage: undefined };
      }
      throw error;
    }
  }
}
