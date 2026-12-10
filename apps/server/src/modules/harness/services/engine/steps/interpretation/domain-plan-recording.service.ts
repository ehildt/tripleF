import { Injectable } from '@nestjs/common';
import { isImageTaskTemplate } from '@triplef/agent/schemas';

import { routeObsidianAssistantResponse } from '../../../../domains/obsidian/helpers/route-obsidian-assistant-response.helper.js';
import { DomainRegistryService } from '../../../../domains/registry/domain-registry.service.js';
import { VisionRoutingService } from '../../../../domains/vision/vision-routing.service.js';
import type { CompiledDomainPlan } from '../../../../helpers/planning/compile-domain-plan.helper.types.js';
import { createDomainAvailabilityRequest } from '../../../../helpers/planning/create-domain-availability-request.helper.js';
import type { HarnessContext } from '../../../context/harness-context.types.js';

/** Routes and records one server-compiled plan on the parent request context. */
@Injectable()
export class DomainPlanRecordingService {
  constructor(
    private readonly visionRouting: VisionRoutingService,
    private readonly domainRegistry: DomainRegistryService,
  ) {}

  record(ctx: HarnessContext, plan: CompiledDomainPlan): void {
    const visionRouted = this.visionRouting.route({ ctx, plan });
    const routed =
      ctx.filters.obsidianAutoSave === true
        ? routeObsidianAssistantResponse({
            requestId: ctx.requestId,
            autoSave: true,
            clarification: ctx.outputs.intent?.needsClarification === true,
            plan: visionRouted,
            registry: this.domainRegistry.getSnapshot(
              createDomainAvailabilityRequest(ctx),
            ),
          })
        : visionRouted;
    const hasNonVisionOutput = routed.units.some(
      (unit) =>
        unit.activation === 'classifier' &&
        unit.required &&
        unit.domain !== 'vision',
    );

    const hasPdfOutput = routed.units.some((unit) => {
      const data = unit.input?.data;
      return (
        unit.domain === 'vision' &&
        typeof data === 'object' &&
        data !== null &&
        'operation' in data &&
        data.operation === 'pdf-page'
      );
    });

    if (
      (hasNonVisionOutput || hasPdfOutput) &&
      ctx.outputs.intent &&
      isImageTaskTemplate(ctx.outputs.intent.template)
    ) {
      // Mixed visual/domain requests need one primary composition, not a
      // terminal image-only response that discards the other required units.
      ctx.outputs.intent.template = 'summary';
    }

    ctx.outputs.selectedPlan = routed.units;
    ctx.outputs.domainDependencies = routed.dependencies;
    ctx.outputs.domainSubscriptions = routed.subscriptions;
    const activeDomains = new Set(ctx.activeDomains);

    for (const unit of routed.units) {
      if (unit.activation !== 'classifier') continue;
      const worker = this.domainRegistry.resolveWorker({
        domain: unit.domain,
        activation: unit.activation,
        request: createDomainAvailabilityRequest(ctx),
      });
      activeDomains.add(worker.definition.domain);
    }

    ctx.activeDomains = [...activeDomains];
  }
}
