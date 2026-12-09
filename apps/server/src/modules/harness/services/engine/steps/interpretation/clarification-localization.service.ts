import { Injectable } from '@nestjs/common';
import {
  buildClarificationTranslationSystemPrompt,
  buildClarificationTranslationUserPrompt,
} from '@triplef/agent/prompts';
import { AiSdkService } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';

import { buildProviderOptions } from '../../../../../ollama/helpers/provider-options.helper.js';
import { findLatestUserText } from '../../../../helpers/interpret/find-latest-user-text.helper.js';
import type { HarnessContext } from '../../../context/harness-context.types.js';

/** Localizes clarification questions without changing the classifier result. */
@Injectable()
export class ClarificationLocalizationService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly aiSdkService: AiSdkService,
  ) {}

  async localize(
    ctx: HarnessContext,
    englishQuestion: string,
    language?: string,
  ): Promise<string> {
    const code = language?.trim().toLowerCase() ?? '';
    if (code === 'en') return englishQuestion;

    const latestUserMessage = findLatestUserText(ctx.request.messages);
    try {
      const { text } = await this.aiSdkService.generateChat({
        model: ctx.model,
        messages: [
          {
            role: 'system',
            content: buildClarificationTranslationSystemPrompt(language),
          },
          {
            role: 'user',
            content: buildClarificationTranslationUserPrompt(
              englishQuestion,
              latestUserMessage,
            ),
          },
        ],
        providerOptions: buildProviderOptions({
          keepAlive: ctx.request.keep_alive,
          numCtx: ctx.request.options?.num_ctx,
        }),
        abortSignal: ctx.abortSignal,
      });
      const trimmed = text.trim();
      return trimmed || englishQuestion;
    } catch (error) {
      this.logger.warn(ClarificationLocalizationService.name, {
        msg: 'Clarification localization failed; using original text',
        requestId: ctx.requestId,
        step: 'interpret',
        language,
        original: englishQuestion,
        err: error instanceof Error ? error : new Error(String(error)),
      });
      return englishQuestion;
    }
  }
}
