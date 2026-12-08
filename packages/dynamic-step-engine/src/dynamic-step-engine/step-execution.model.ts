/** Step that has not started. */
interface IdleStepState {
  /** Initial state before dependency selection. */
  status: 'idle';
}

/** Step currently executing. */
interface RunningStepState {
  /** Transient state while the handler promise is pending. */
  status: 'running';
}

/** Step that completed successfully. */
interface DoneStepState {
  /** Successful terminal state that satisfies dependent steps. */
  status: 'done';
}

/** Step stopped by cancellation before producing an output. */
interface CancelledStepState {
  /** Terminal cancellation state that does not satisfy dependent steps. */
  status: 'cancelled';
}

/** Step deliberately excluded by its activation predicate. */
interface SkippedStepState {
  /** Terminal exclusion state that satisfies dependent steps without executing. */
  status: 'skipped';
}

/** Step that failed while preserving its original thrown value. */
interface ErrorStepState {
  /** Failed terminal state recorded before the original error is rethrown. */
  status: 'error';
  /** Exact thrown value retained for inspection without conversion. */
  error: unknown;
}

/** Lifecycle state tracked independently for each registered step. */
export type StepState =
  IdleStepState | RunningStepState | DoneStepState | CancelledStepState | SkippedStepState | ErrorStepState;

/** Minimal mutable context required by the request-local execution loop. */
export interface StepExecutionContext<
  TStepId extends string,
  TDomain extends string,
  TDoneReason extends string = never,
> {
  /** Caller-defined request identifier used for log correlation. */
  requestId: string;
  /** Domain registries activated for this request; core is always included. */
  activeDomains: TDomain[];
  /** Lifecycle state keyed by registered step. */
  steps: Map<TStepId, StepState>;
  /** Whether execution has reached a terminal state. */
  done: boolean;
  /** Engine-owned cancellation/error reasons plus caller-defined outcomes. */
  doneReason?: 'cancelled' | 'error' | TDoneReason;
  /** Cancellation signal shared with the executing handler. */
  abortSignal: AbortSignal;
}

/**
 * Type-level application contract shared by every engine and registry API.
 * These members describe types only; no runtime contract object is constructed.
 */
export interface StepExecutionContract<
  TStepId extends string = string,
  TDomain extends string = string,
  TRole extends string = string,
  TDoneReason extends string = never,
  TContext extends StepExecutionContext<TStepId, TDomain, TDoneReason> = StepExecutionContext<
    TStepId,
    TDomain,
    TDoneReason
  >,
> {
  /** Caller-defined step identifier union. */
  stepId: TStepId;
  /** Caller-defined domain identifier union. */
  domain: TDomain;
  /** Caller-defined worker role union. */
  role: TRole;
  /** Complete caller-defined execution context. */
  context: TContext;
}

/** Constraint accepted by every producer without restricting caller-specific fields. */
export type AnyStepExecutionContract = StepExecutionContract<any, any, any, any, any>;

/** Step identifier carried by an execution contract. */
export type StepIdOf<TContract extends AnyStepExecutionContract> = TContract['stepId'];

/** Domain identifier carried by an execution contract. */
export type DomainOf<TContract extends AnyStepExecutionContract> = TContract['domain'];

/** Worker role carried by an execution contract. */
export type RoleOf<TContract extends AnyStepExecutionContract> = TContract['role'];

/** Execution context carried by an execution contract. */
export type ContextOf<TContract extends AnyStepExecutionContract> = TContract['context'];
