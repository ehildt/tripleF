import { Injectable } from '@nestjs/common';

import type { HarnessDomainRun } from '../../../../generated/prisma/client.js';
import { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';
import { createDomainAvailabilityRequest } from '../../helpers/planning/create-domain-availability-request.helper.js';
import type { HarnessContext } from '../context/harness-context.types.js';
import { createDomainPlanHash } from '../runs/create-domain-plan-hash.helper.js';
import { DomainPlanRepository } from '../runs/domain-plan.repository.js';
import { HARNESS_DOMAIN_PLAN_VERSION } from '../runs/harness-run.constant.js';
import { HarnessInterpretationCheckpointSchema } from '../runs/harness-run-checkpoint.schema.js';
import { restoreDomainPlan } from '../runs/helpers/restore-domain-plan.helper.js';

/** Restores a validated parent checkpoint without repeating interpretation. */
@Injectable()
export class ParentCheckpointService {
  constructor(
    private readonly plans: DomainPlanRepository,
    private readonly domains: DomainRegistryService,
  ) {}

  /** Return false for a fresh run; otherwise restore plan, usage, and step state. */
  async restore(
    ctx: HarnessContext,
    run: HarnessDomainRun,
    inputHash: string = ctx.inputHash ?? '',
  ): Promise<boolean> {
    if (run.requestId !== ctx.requestId)
      throw new Error('Harness checkpoint request identity mismatch');

    if (run.interpretation === null) return false;

    if (
      run.planVersion !== HARNESS_DOMAIN_PLAN_VERSION ||
      run.planHash === null
    )
      throw new Error('Harness checkpoint requires a persisted domain plan');

    const checkpoint = HarnessInterpretationCheckpointSchema.parse(
      run.interpretation,
    );

    if (checkpoint.inputHash !== inputHash)
      throw new Error('Harness checkpoint input hash mismatch');

    const units = await this.plans.listUnits(run.requestId);
    const dependencies = await this.plans.listDependencies(run.requestId);
    const subscriptions = await this.plans.listSubscriptions(run.requestId);
    const plan = restoreDomainPlan({ units, dependencies, subscriptions });

    if (createDomainPlanHash(plan) !== run.planHash)
      throw new Error('Harness checkpoint plan hash mismatch');

    ctx.outputs.intent = checkpoint.intent;
    ctx.outputs.selectedPlan = plan.units;
    ctx.outputs.domainDependencies = plan.dependencies;
    ctx.outputs.domainSubscriptions = plan.subscriptions;
    ctx.outputs.inputTokens = checkpoint.inputTokens;
    ctx.outputs.outputTokens = checkpoint.outputTokens;

    const activeDomains = new Set(ctx.activeDomains);

    for (const unit of plan.units) {
      if (unit.activation !== 'classifier') continue;
      const worker = this.domains.resolveWorker({
        domain: unit.domain,
        activation: unit.activation,
        request: createDomainAvailabilityRequest(ctx),
      });
      activeDomains.add(worker.definition.domain);
    }

    ctx.activeDomains = [...activeDomains];
    ctx.steps.set('interpret', { status: 'done' });

    if (
      checkpoint.intent.needsClarification &&
      checkpoint.intent.clarificationQuestion
    ) {
      ctx.done = true;
      ctx.doneReason = 'clarification';
    }

    return true;
  }
}
