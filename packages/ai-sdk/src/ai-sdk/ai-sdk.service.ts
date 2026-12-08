import { Inject, Injectable } from '@nestjs/common';
import { generateText, smoothStream, stepCountIs, streamText } from 'ai';

import { toAiSdkMessages } from './helpers/ai-sdk-message.helper.ts';
import { createPrepareStep } from './helpers/create-prepare-step.helper.ts';
import { createToolResultCollector } from './helpers/create-tool-result-collector.helper.ts';
import {
  type GenerateChatParams,
  type GenerateWithToolsParams,
  type GenerateWithToolsResult,
  type StreamChatParams,
} from './types/ai-sdk-params.types.ts';
import { AI_SDK_CONFIG } from './ai-sdk.constants.ts';
import { AiSdkConfig } from './ai-sdk.model.ts';

@Injectable()
export class AiSdkService {
  constructor(@Inject(AI_SDK_CONFIG) private readonly config: AiSdkConfig) {}

  async streamChat(params: StreamChatParams): Promise<ReturnType<typeof streamText>> {
    const model = this.config.createModel(params.model);
    const { system, messages } = toAiSdkMessages(params.messages);
    const timeout = params.timeout ?? {
      totalMs: this.config.streamTotalTimeoutMs,
      chunkMs: this.config.streamChunkTimeoutMs,
    };

    const experimentalTransform =
      (params.smoothStream ?? this.config.enableSmoothStream)
        ? smoothStream({ delayInMs: 10, chunking: 'word' })
        : undefined;

    return streamText({
      model,
      system,
      messages: messages as any,
      tools: params.tools,
      allowSystemInMessages: false,
      stopWhen: stepCountIs(5),
      ...(experimentalTransform ? { experimental_transform: experimentalTransform } : {}),
      abortSignal: params.abortSignal,
      timeout,
      providerOptions: params.providerOptions,
    });
  }

  async generateChat(params: GenerateChatParams): ReturnType<typeof generateText> {
    const model = this.config.createModel(params.model);
    const { system, messages } = toAiSdkMessages(params.messages);
    const timeout = params.timeout ?? this.config.generateTotalTimeoutMs;

    return generateText({
      model,
      system,
      messages: messages as any,
      tools: params.tools,
      allowSystemInMessages: false,
      stopWhen: stepCountIs(5),
      abortSignal: params.abortSignal,
      timeout,
      providerOptions: params.providerOptions,
    });
  }

  async generateWithTools(params: GenerateWithToolsParams): Promise<GenerateWithToolsResult> {
    const model = this.config.createModel(params.model);
    const { system, messages } = toAiSdkMessages(params.messages);
    const collector = createToolResultCollector(params.onToolResult);
    const hasTools = Object.keys(params.tools).length > 0;
    const timeout = params.timeout ?? this.config.generateTotalTimeoutMs;

    const result = await generateText({
      model,
      system,
      messages: messages as any,
      tools: params.tools,
      ...(params.activeTools !== undefined ? { activeTools: [...params.activeTools] } : {}),
      ...(params.toolCallConcurrency !== undefined ? { toolCallConcurrency: params.toolCallConcurrency } : {}),
      allowSystemInMessages: false,
      stopWhen: stepCountIs(params.maxSteps ?? 1),
      ...(hasTools ? { toolChoice: params.toolChoice ?? ('required' as const) } : {}),
      // Chained waves (maxSteps > 1): the first step stays toolChoice-required
      // (the mandatory classifier-picked wave must fire), but follow-up steps
      // may finalize with text — a deep-dive chain that is satisfied after
      // gathering must not be forced into another tool call (the AI SDK throws
      // ToolChoiceViolationError otherwise). Steps already executed ⇒ steps
      // list is non-empty, so 'required' only ever governs step one. An
      // explicit caller toolChoice still wins (no toolChoice override then).
      // Follow-up steps also prune reasoning parts from the accumulated
      // transcript (see below).
      ...(hasTools && (params.maxSteps ?? 1) > 1 ? { prepareStep: createPrepareStep(params.toolChoice) } : {}),
      abortSignal: params.abortSignal,
      timeout,
      providerOptions: params.providerOptions,
      onStepEnd: collector.onStepEnd,
    });

    return {
      text: result.text,
      toolResults: collector.results,
      usage: result.usage
        ? {
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
          }
        : undefined,
    };
  }
}
