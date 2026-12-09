import { Injectable } from '@nestjs/common';
import type { IntentResult } from '@triplef/agent/schemas';
import { isImageTaskTemplate } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';

import type { HarnessContext } from '../../../context/harness-context.types.js';

import { IMAGE_REQUIRED_TEMPLATE_FALLBACKS } from './intent-policy.constant.js';

/** Applies server-owned response and media policy to a validated intent. */
@Injectable()
export class IntentPolicyService {
  constructor(private readonly logger: CoreLoggerService) {}

  apply(ctx: HarnessContext, intent: IntentResult): void {
    this.enforceImageRequiredGuardrail(ctx, intent);
    this.enforceVisionSupport(ctx, intent);
    intent.imageCount = Math.max(0, intent.imageCount ?? 0);
    intent.videoCount = Math.max(0, intent.videoCount ?? 0);
  }

  private enforceVisionSupport(
    ctx: HarnessContext,
    intent: IntentResult,
  ): void {
    if (!ctx.visionExcluded) return;

    intent.template = 'text';
    intent.prompt = 'default';
    intent.tools = [];
    intent.plan = {};
    intent.needsClarification = false;
    intent.clarificationQuestion = undefined;
  }

  private enforceImageRequiredGuardrail(
    ctx: HarnessContext,
    intent: IntentResult,
  ): void {
    if (!isImageTaskTemplate(intent.template)) return;

    const hasImages = ctx.buffers.length > 0 || ctx.processedMeta.length > 0;

    if (hasImages) {
      intent.needsClarification = false;
      intent.clarificationQuestion = undefined;
      return;
    }

    // Respect a classifier-set clarification so the user can re-attach an
    // image referenced from an earlier turn.
    if (intent.needsClarification) return;

    const fallbackTemplate = IMAGE_REQUIRED_TEMPLATE_FALLBACKS[intent.template];

    this.logger.warn(IntentPolicyService.name, {
      msg: 'Image-only template downgraded',
      requestId: ctx.requestId,
      step: 'interpret',
      template: intent.template,
      fallbackTemplate,
    });

    intent.template = fallbackTemplate;
    intent.prompt = 'default';
    intent.plan = {};
  }
}
