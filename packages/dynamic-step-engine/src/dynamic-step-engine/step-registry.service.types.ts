import type {
  AnyStepExecutionContract,
  ContextOf,
  DomainOf,
  RoleOf,
  StepExecutionContract,
  StepIdOf,
} from './step-execution.model.ts';

/** Work unit accepted by the registry for its caller-defined context. */
export interface RegisteredStepHandler<TContract extends AnyStepExecutionContract = StepExecutionContract> {
  /** Execute the step against the caller-owned request context. */
  execute(ctx: ContextOf<TContract>): Promise<void>;
}

/** Optional metadata attached to a dynamically selected step. */
interface StepMetadata<TContract extends AnyStepExecutionContract> {
  /** Stable domain identifier used by the caller's execution contract. */
  domain?: DomainOf<TContract>;
  /** Caller-defined worker role. */
  role?: RoleOf<TContract>;
  /** Decide from current shared outputs whether this request should execute the step. */
  when?: (ctx: ContextOf<TContract>) => boolean;
}

/** Core or caller-defined domain registry identifier. */
export type StepRegistryId<TContract extends AnyStepExecutionContract = StepExecutionContract> =
  'core' | DomainOf<TContract>;

/** Named input for adding one reusable step to the application catalog. */
export interface StepRegistrationInput<
  TContract extends AnyStepExecutionContract = StepExecutionContract,
> extends StepMetadata<TContract> {
  /** Caller-defined step identifier. */
  id: StepIdOf<TContract>;
  /** The step's work unit. */
  handler: RegisteredStepHandler<TContract>;
  /** Steps that must complete before this one runs. */
  dependsOn?: StepIdOf<TContract>[];
}

/** Handler, dependencies, and optional role metadata for one request step. */
export interface StepRegistration<
  TContract extends AnyStepExecutionContract = StepExecutionContract,
> extends StepMetadata<TContract> {
  /** The step's work unit. */
  handler: RegisteredStepHandler<TContract>;
  /** Steps that must complete before this one runs. */
  deps: StepIdOf<TContract>[];
}

/** One core or domain-owned step table. */
export type StepRegistry<TContract extends AnyStepExecutionContract = StepExecutionContract> = Map<
  StepIdOf<TContract>,
  StepRegistration<TContract>
>;

/** Read-only request-local registry operations required by the engine. */
export interface StepRegistrySnapshot<
  TContract extends AnyStepExecutionContract = StepExecutionContract,
> extends Iterable<[StepIdOf<TContract>, StepRegistration<TContract>]> {
  /** Resolve one materialized registration. */
  get(id: StepIdOf<TContract>): StepRegistration<TContract> | undefined;
  /** Report whether a materialized registration exists. */
  has(id: StepIdOf<TContract>): boolean;
  /** Iterate materialized IDs in deterministic registration order. */
  keys(): IterableIterator<StepIdOf<TContract>>;
}

/** Application catalog capable of materializing isolated request snapshots. */
export interface StepRegistryReader<TContract extends AnyStepExecutionContract = StepExecutionContract> {
  /** Create the core plus selected-domain snapshot for one request. */
  createRequestRegistry(options?: RequestStepRegistryOptions<TContract>): StepRegistrySnapshot<TContract>;
}

/** Selects domain registries to materialize beside the mandatory core registry. */
export interface RequestStepRegistryOptions<TContract extends AnyStepExecutionContract = StepExecutionContract> {
  /** Stable domain registry IDs activated for the current request. */
  domains?: readonly DomainOf<TContract>[];
}
