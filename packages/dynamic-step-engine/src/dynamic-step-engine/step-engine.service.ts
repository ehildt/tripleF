import { Injectable } from '@nestjs/common';

import type { AnyStepExecutionContract, ContextOf, StepIdOf } from './step-execution.model.ts';
import type { StepRegistryReader, StepRegistrySnapshot } from './step-registry.service.types.ts';

type AnyStepRegistry = StepRegistryReader<any>;
type DefaultStepRegistry = StepRegistryReader;

type ContractOf<TRegistry> =
  TRegistry extends StepRegistryReader<infer TContract extends AnyStepExecutionContract> ? TContract : never;

type RegistrySnapshot<TRegistry extends AnyStepRegistry> = StepRegistrySnapshot<ContractOf<TRegistry>>;
type EngineContext<TRegistry extends AnyStepRegistry> = ContextOf<ContractOf<TRegistry>>;
type EngineStepId<TRegistry extends AnyStepRegistry> = StepIdOf<ContractOf<TRegistry>>;

/**
 * Request-local dynamic execution over isolated core/domain registry snapshots.
 * The engine is deliberately sequential and owns no scheduler or queue policy.
 */
@Injectable()
export class StepEngineService<TRegistry extends AnyStepRegistry = DefaultStepRegistry> {
  constructor(private readonly stepRegistryService: TRegistry) {}

  /** Execute one request against core and its activated domain registries. */
  async run(ctx: EngineContext<TRegistry>): Promise<void> {
    const registry = this.stepRegistryService.createRequestRegistry({
      domains: ctx.activeDomains,
    });

    this.syncContext(ctx, registry);

    while (!this.isFinished(ctx)) {
      const step = this.selectNext(ctx, registry);
      if (!step) {
        ctx.done = true;
        ctx.doneReason = 'error';
        throw new Error('No runnable step found');
      }
      await this.execute(step, ctx, registry);
    }
  }

  /** Reconcile pre-seeded context state with this request's dynamic plan. */
  private syncContext(ctx: EngineContext<TRegistry>, registry: RegistrySnapshot<TRegistry>): void {
    for (const id of ctx.steps.keys()) if (!registry.has(id)) ctx.steps.delete(id);

    for (const id of registry.keys()) if (!ctx.steps.has(id)) ctx.steps.set(id, { status: 'idle' });
  }

  /** Report whether the caller finished the request or every state is terminal. */
  isFinished(ctx: EngineContext<TRegistry>): boolean {
    if (ctx.done) return true;

    for (const [, state] of ctx.steps)
      if (state.status !== 'done' && state.status !== 'cancelled' && state.status !== 'skipped') return false;

    return true;
  }

  /** Select the first idle step whose dependencies are done or skipped. */
  selectNext(
    ctx: EngineContext<TRegistry>,
    registry: RegistrySnapshot<TRegistry>,
  ): EngineStepId<TRegistry> | undefined {
    for (const [id, { deps }] of registry) {
      const current = ctx.steps.get(id);
      if (!current || current.status !== 'idle') continue;

      const depsDone = deps.every((dep) => {
        const status = ctx.steps.get(dep)?.status;
        return status === 'done' || status === 'skipped';
      });

      if (depsDone) return id;
    }

    return undefined;
  }

  /** Execute one selected step and record its terminal state or cancellation. */
  async execute(
    stepId: EngineStepId<TRegistry>,
    ctx: EngineContext<TRegistry>,
    registry: RegistrySnapshot<TRegistry>,
  ): Promise<void> {
    ctx.steps.set(stepId, { status: 'running' });

    try {
      const registration = registry.get(stepId);
      if (!registration) throw new Error(`Unknown step: ${stepId}`);

      if (registration.when && !registration.when(ctx)) {
        ctx.steps.set(stepId, { status: 'skipped' });
        return;
      }

      await registration.handler.execute(ctx);
      ctx.steps.set(stepId, { status: 'done' });
    } catch (error) {
      if (ctx.abortSignal.aborted) {
        ctx.steps.set(stepId, { status: 'cancelled' });
        ctx.done = true;
        ctx.doneReason = 'cancelled';
        return;
      }

      ctx.steps.set(stepId, { status: 'error', error });
      ctx.done = true;
      ctx.doneReason = 'error';

      throw error;
    }
  }
}
