import { Injectable } from '@nestjs/common';

import type { AnyStepExecutionContract, StepExecutionContract, StepIdOf } from './step-execution.model.ts';
import { CORE_STEP_REGISTRY_ID } from './step-registry.constant.ts';
import type {
  RequestStepRegistryOptions,
  StepRegistration,
  StepRegistrationInput,
  StepRegistry,
  StepRegistryId,
  StepRegistryReader,
  StepRegistrySnapshot,
} from './step-registry.service.types.ts';

/**
 * Generic core/domain registries with deterministic step ownership. Request
 * snapshots preserve registration ownership without sharing mutable records,
 * maps, routing indices, or dependency arrays.
 */
@Injectable()
export class StepRegistryService<TContract extends AnyStepExecutionContract = StepExecutionContract>
  implements
    StepRegistryReader<TContract>,
    StepRegistrySnapshot<TContract>,
    Iterable<[StepIdOf<TContract>, StepRegistration<TContract>]>
{
  private readonly registries = new Map<StepRegistryId<TContract>, StepRegistry<TContract>>([
    [CORE_STEP_REGISTRY_ID, new Map()],
  ]);
  private readonly owners = new Map<StepIdOf<TContract>, StepRegistryId<TContract>>();

  /** Register or replace a step within its owning core/domain registry. */
  addStep(registration: StepRegistrationInput<TContract>): this {
    const { id, handler, dependsOn = [], ...metadata } = registration;
    const registryId = metadata.domain ?? CORE_STEP_REGISTRY_ID;
    const currentOwner = this.owners.get(id);

    if (currentOwner && currentOwner !== registryId)
      throw new Error(`Step "${id}" is already registered in registry "${currentOwner}"`);

    let registry = this.registries.get(registryId);

    if (!registry) {
      registry = new Map();
      this.registries.set(registryId, registry);
    }

    registry.set(id, {
      ...metadata,
      handler,
      deps: [...dependsOn],
    });

    this.owners.set(id, registryId);
    return this;
  }

  /** Resolve a step directly through its owning registry. */
  get(id: StepIdOf<TContract>): StepRegistration<TContract> | undefined {
    const registryId = this.owners.get(id);
    return registryId ? this.registries.get(registryId)?.get(id) : undefined;
  }

  /** Return whether the step exists in any materialized registry. */
  has(id: StepIdOf<TContract>): boolean {
    return this.owners.has(id);
  }

  /** Remove a step from its owning registry and the routing index. */
  removeStep(id: StepIdOf<TContract>): this {
    const registryId = this.owners.get(id);
    if (registryId) this.registries.get(registryId)?.delete(id);
    this.owners.delete(id);
    return this;
  }

  /** Remove all steps and domain registries while retaining the core registry. */
  clear(): this {
    this.registries.clear();
    this.registries.set(CORE_STEP_REGISTRY_ID, new Map());
    this.owners.clear();
    return this;
  }

  /** Stable identifiers of the registries materialized in this instance. */
  getRegistryIds(): StepRegistryId<TContract>[] {
    return [...this.registries.keys()];
  }

  /** Identify a step's owner without scanning other registries. */
  getRegistryId(id: StepIdOf<TContract>): StepRegistryId<TContract> | undefined {
    return this.owners.get(id);
  }

  /** Number of routed steps across all materialized registries. */
  get size(): number {
    return this.owners.size;
  }

  /** Step IDs in deterministic registry/registration order. */
  keys(): IterableIterator<StepIdOf<TContract>> {
    return this.owners.keys();
  }

  /** Iterate registrations without exposing or constructing a combined map. */
  *entries(): IterableIterator<[StepIdOf<TContract>, StepRegistration<TContract>]> {
    for (const [id, registryId] of this.owners) {
      const registration = this.registries.get(registryId)?.get(id);
      if (registration) yield [id, registration];
    }
  }

  [Symbol.iterator](): IterableIterator<[StepIdOf<TContract>, StepRegistration<TContract>]> {
    return this.entries();
  }

  /**
   * Clone core and only the selected domains for one request. Registration
   * records, dependency arrays, registry maps, and the ownership index are
   * request-local; unknown domain activation is rejected explicitly.
   */
  createRequestRegistry(options: RequestStepRegistryOptions<TContract> = {}): StepRegistryService<TContract> {
    const snapshot = new StepRegistryService<TContract>();
    const selected = new Set<StepRegistryId<TContract>>([CORE_STEP_REGISTRY_ID, ...(options.domains ?? [])]);

    for (const registryId of selected) {
      const registry = this.registries.get(registryId);

      if (!registry) throw new Error(`Unknown step registry: ${registryId}`);

      const cloned: StepRegistry<TContract> = new Map(
        [...registry].map(([id, registration]) => [id, { ...registration, deps: [...registration.deps] }]),
      );

      snapshot.registries.set(registryId, cloned);
      for (const id of cloned.keys()) snapshot.owners.set(id, registryId);
    }

    return snapshot;
  }
}
