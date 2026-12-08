/** Public inputs shared by domain-scoped worker prompt builders. */
export interface DomainWorkerPromptParams {
  /** Self-contained task compiled for this execution unit. */
  task: string;
  /** Effective domain-owned and explicitly inherited tools. */
  toolNames: readonly string[];
  /** Optional classifier-detected language used for tool queries. */
  language?: string;
}

/** Inputs for workers whose external queries need explicit temporal grounding. */
export interface TimedDomainWorkerPromptParams extends DomainWorkerPromptParams {
  /** Caller-supplied current timestamp; prompt builders never read the clock. */
  currentTimestamp: string;
}

/** Complete input for the shared domain-worker prompt composition. */
export interface BuildDomainWorkerPromptParams extends DomainWorkerPromptParams {
  /** Explicit assistant role exposed in the worker instructions. */
  role: string;
  /** Domain-owned task, query, safety, and output guidance. */
  instructions: string;
}
