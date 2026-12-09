import { Injectable } from '@nestjs/common';

import { HARNESS_ACTIVITY_KEYS } from '../../../helpers/activity/harness-activity.helper.js';
import { resolveRespondStatus } from '../../../helpers/respond/resolve-respond-status.helper.js';
import type { HarnessContext } from '../../context/harness-context.types.js';
import { StepHandler } from '../harness-step.interface.js';

import { ResponseDataGuardService } from './response/response-data-guard.service.js';
import { ResponseEventService } from './response/response-event.service.js';
import { ResponseFinalizationService } from './response/response-finalization.service.js';
import { ResponseGalleryService } from './response/response-gallery.service.js';
import { ResponseGenerationService } from './response/response-generation.service.js';

/** Coordinates the single terminal Assistant response lifecycle. */
@Injectable()
export class RespondStepService implements StepHandler {
  constructor(
    private readonly galleries: ResponseGalleryService,
    private readonly events: ResponseEventService,
    private readonly generation: ResponseGenerationService,
    private readonly dataGuards: ResponseDataGuardService,
    private readonly finalization: ResponseFinalizationService,
  ) {}

  /** Execute the tool-free primary Assistant role in the minimal dynamic plan. */
  executeAssistant(ctx: HarnessContext): Promise<void> {
    if (ctx.outputs.intent) ctx.outputs.intent.tools = [];
    return this.execute(ctx);
  }

  async execute(ctx: HarnessContext): Promise<void> {
    if (!ctx.outputs.intent) {
      throw new Error('Missing interpret output — respond cannot run');
    }

    const status = resolveRespondStatus(ctx);
    if (status) await this.events.emitStatus(ctx, status);

    const gallery = await this.galleries.prepare(ctx);
    await this.events.emitStatus(ctx, HARNESS_ACTIVITY_KEYS.responding);

    const generated = await this.generation.generate(
      ctx,
      gallery.responseItems,
    );
    const data = this.dataGuards.apply(
      ctx,
      generated.data,
      gallery.limitedItems,
      gallery.responseItems,
    );
    await this.finalization.finalize(
      ctx,
      { ...generated, data },
      gallery.responseItems,
    );
  }
}
