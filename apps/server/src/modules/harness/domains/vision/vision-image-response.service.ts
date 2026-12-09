import { Injectable } from '@nestjs/common';
import { buildCorrectionPrompt } from '@triplef/agent/prompts';
import {
  compareSchema,
  describeSchema,
  ocrSchema,
} from '@triplef/agent/schemas';
import { AiSdkService } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';

import { buildProviderOptions } from '../../../ollama/helpers/provider-options.helper.js';
import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import { ResponseValidatorService } from '../../services/response/response-validator.service.js';

import { buildVisionImageMessages } from './helpers/build-vision-image-messages.helper.js';
import type {
  VisionImageResponseParams,
  VisionImageResponseResult,
} from './vision-image-response.service.types.js';

const MAX_VISION_JSON_RETRIES = 3;

/** Executes and validates describe/compare/OCR output for one parent-terminal Vision unit. */
@Injectable()
export class VisionImageResponseService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly aiSdk: AiSdkService,
    private readonly responseValidator: ResponseValidatorService,
    private readonly providerOverrides: ProviderOverridesService,
  ) {}

  /** Produce one validated image result; bounded correction failures reject the unit. */
  async execute(
    params: VisionImageResponseParams,
  ): Promise<VisionImageResponseResult> {
    const baseMessages = buildVisionImageMessages({
      ctx: params.ctx,
      task: params.task,
      buffers: params.buffers,
      sources: this.providerOverrides.getConfig().sources,
    });

    const messages = [...baseMessages];
    let inputTokens = 0;
    let outputTokens = 0;

    for (let attempt = 1; attempt <= MAX_VISION_JSON_RETRIES; attempt++) {
      const result = await this.aiSdk.generateChat({
        model: params.ctx.model,
        messages,
        providerOptions: buildProviderOptions({
          keepAlive: params.ctx.request.keep_alive,
          numCtx: params.ctx.request.options?.num_ctx,
          think: params.ctx.request.think,
        }),
        tools: {},
        abortSignal: params.ctx.abortSignal,
      });
      inputTokens += result.usage?.inputTokens ?? 0;
      outputTokens += result.usage?.outputTokens ?? 0;

      const validation = this.responseValidator.validateValidatedResponse(
        result.text,
        params.task.operation,
      );

      if (validation.valid) {
        const content = await this.responseValidator.verifyOutputImageUrls(
          validation.content,
        );

        const data = JSON.parse(content) as Record<string, unknown>;
        this.logger.info(VisionImageResponseService.name, {
          msg: 'Vision image output validated',
          requestId: params.ctx.requestId,
          unitId: params.ctx.unitId,
          domain: params.ctx.domain,
          operation: params.task.operation,
          attempt,
        });

        return this.createResult(params.task.operation, content, data, {
          inputTokens,
          outputTokens,
        });
      }

      this.logger.warn(VisionImageResponseService.name, {
        msg: 'Vision image JSON validation failed',
        requestId: params.ctx.requestId,
        unitId: params.ctx.unitId,
        domain: params.ctx.domain,
        operation: params.task.operation,
        attempt,
        validationError: validation.error,
      });

      if (attempt < MAX_VISION_JSON_RETRIES) {
        messages.push({
          role: 'system',
          content: buildCorrectionPrompt(
            validation.error,
            params.task.operation,
            { finalAttempt: attempt + 1 === MAX_VISION_JSON_RETRIES },
          ),
        });
      }
    }

    throw new Error(
      `Failed to produce valid Vision ${params.task.operation} output after ${MAX_VISION_JSON_RETRIES} attempts`,
    );
  }

  /** Parse the validated branch once more through its producer-owned public schema. */
  private createResult(
    operation: VisionImageResponseParams['task']['operation'],
    content: string,
    data: Record<string, unknown>,
    usage: VisionImageResponseResult['usage'],
  ): VisionImageResponseResult {
    if (operation === 'describe')
      return {
        operation,
        result: describeSchema.parse(data),
        content,
        data,
        usage,
      };

    if (operation === 'compare')
      return {
        operation,
        result: compareSchema.parse(data),
        content,
        data,
        usage,
      };

    return {
      operation: 'ocr',
      result: ocrSchema.parse(data),
      content,
      data,
      usage,
    };
  }
}
