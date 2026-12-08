import { Injectable } from '@nestjs/common';
import { languageCorrectionPrompt } from '@triplef/agent/prompts';
import { formatCurrentTimestamp } from '@triplef/agent/prompts';
import { type IntentResult } from '@triplef/agent/schemas';
import type { InputMessage } from '@triplef/ai-sdk';
import { AiSdkService } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';

import { buildProviderOptions } from '../../ollama/helpers/provider-options.helper.js';
import { buildClassifyMessages } from '../helpers/interpret/build-classify-messages.helper.js';
import { buildIntentCorrectionMessage } from '../helpers/interpret/build-intent-correction-message.helper.js';
import { parseIntent } from '../helpers/interpret/parse-intent.helper.js';
import { compileDomainPlan } from '../helpers/planning/compile-domain-plan.helper.js';
import type { CompiledDomainPlan } from '../helpers/planning/compile-domain-plan.helper.types.js';
import { consumeResponseStream } from '../helpers/stream/consume-response-stream.helper.js';
import { ClassifierCapabilityService } from '../services/planning/classifier-capability.service.js';

import type {
  InterpretParams,
  InterpretResult,
} from './interpret.action.types.js';
const MAX_INTERPRET_RETRIES = 3;

@Injectable()
export class InterpretActionService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly aiSdkService: AiSdkService,
    private readonly classifierCapabilities: ClassifierCapabilityService,
  ) {}

  /**
   * Phase 1 — Interpret.
   *
   * Classifies the user intent and produces an execution plan:
   * - selected template + prompt variant
   * - external tools to invoke
   * - image processing plan (resize + optional preprocessing variants)
   *
   * No tools are executed and no response is produced here.
   */
  async execute(params: InterpretParams): Promise<InterpretResult> {
    const { enabledToolNames, domainCapabilities } =
      this.classifierCapabilities.getSnapshot();
    const classifyMessages: InputMessage[] = buildClassifyMessages({
      messages: params.messages,
      enabledToolNames,
      language: params.language,
      memoryProbe: params.memoryProbe,
      personaName: params.personaName,
      domainCapabilities,
      currentTimestamp: formatCurrentTimestamp(),
    });

    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let lastIntent: IntentResult | undefined;
    let lastDomainPlan: CompiledDomainPlan | undefined;

    for (let attempt = 1; attempt <= MAX_INTERPRET_RETRIES; attempt++) {
      // Stream the classifier so its reasoning (thinking) reaches the client
      // during the "understanding" phase — the same thinking experience the
      // respond step provides. Text is accumulated for intent parsing.
      const stream = await this.aiSdkService.streamChat({
        model: params.model,
        messages: classifyMessages,
        providerOptions: buildProviderOptions({
          keepAlive: params.keepAlive,
          numCtx: params.numCtx,
          think: params.think,
        }),
        tools: {},
        abortSignal: params.abortSignal,
      });

      const { content, inputTokens, outputTokens } =
        await consumeResponseStream(stream.fullStream, {
          onReasoningDelta: params.onReasoningDelta,
        });

      totalInputTokens += inputTokens;
      totalOutputTokens += outputTokens;

      // An aborted stream can end with empty content rather than a provider
      // exception. Cancellation must bypass JSON parsing and retry handling.
      this.throwIfCancelled(params.abortSignal);

      let intent: IntentResult;
      let domainPlan: CompiledDomainPlan;
      try {
        intent = parseIntent(
          params.requestId,
          content,
          enabledToolNames,
          domainCapabilities,
        );
        domainPlan = compileDomainPlan({
          requestId: params.requestId,
          plan: intent.executionPlan,
          capabilities: domainCapabilities,
          clarification: intent.needsClarification,
        });
      } catch (error) {
        this.logger.warn(InterpretActionService.name, {
          msg: 'Intent parse failed',
          requestId: params.requestId,
          step: 'interpret',
          rawOutput: content,
          err: error instanceof Error ? error : new Error(String(error)),
        });
        // Structurally invalid JSON (incl. empty output) — retry with a
        // correction prompt, mirroring the response step's validateWithRetries.
        if (attempt === MAX_INTERPRET_RETRIES) throw error;
        classifyMessages.push(buildIntentCorrectionMessage(error));
        continue;
      }
      lastIntent = intent;
      lastDomainPlan = domainPlan;
      params.onIntent?.(intent);
      params.onDomainPlan?.(domainPlan);

      this.logger.info(InterpretActionService.name, {
        msg: 'Intent classified',
        requestId: params.requestId,
        step: 'interpret',
        model: params.model,
        attempt,
        language: intent.language,
        template: intent.template,
        prompt: intent.prompt,
        tools: intent.tools,
        plan: intent.plan,
        executionPlan: intent.executionPlan,
        selectedPlan: domainPlan.units.map(
          ({ id, domain, required, activation }) => ({
            id,
            domain,
            required,
            activation,
          }),
        ),
        domainSubscriptions: domainPlan.subscriptions.length,
        reasoning: intent.reasoning,
        contextSummary: intent.contextSummary,
        clarification: intent.needsClarification,
        inputTokens,
        outputTokens,
      });

      if (
        typeof intent.language === 'string' &&
        intent.language.trim().length > 0
      ) {
        return {
          intent,
          inputTokens: totalInputTokens || undefined,
          outputTokens: totalOutputTokens || undefined,
        };
      }

      this.logger.warn(InterpretActionService.name, {
        msg: 'Intent language missing',
        requestId: params.requestId,
        step: 'interpret',
        attempt,
        template: intent.template,
      });

      if (attempt < MAX_INTERPRET_RETRIES) {
        classifyMessages.push({
          role: 'system',
          content: languageCorrectionPrompt,
        });
      }
    }

    // All retries exhausted — leave the language unset and let downstream
    // steps mirror the user's latest message instead of forcing English.
    if (lastIntent) {
      params.onIntent?.(lastIntent);
      params.onDomainPlan?.(lastDomainPlan!);

      this.logger.warn(InterpretActionService.name, {
        msg: 'Interpret retries exhausted; language left unset',
        requestId: params.requestId,
        step: 'interpret',
        model: params.model,
        inputTokens: totalInputTokens,
        outputTokens: totalOutputTokens,
      });
    }

    return {
      intent: lastIntent!,
      inputTokens: totalInputTokens || undefined,
      outputTokens: totalOutputTokens || undefined,
    };
  }

  /** Stop before parsing or retrying when the client aborted the stream. */
  private throwIfCancelled(signal?: AbortSignal): void {
    if (!signal?.aborted) return;
    throw new Error('Request cancelled', { cause: signal.reason });
  }
}
