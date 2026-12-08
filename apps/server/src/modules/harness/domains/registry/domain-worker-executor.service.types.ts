import type { DomainUsage } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type { DomainDefinition } from './domain-definition.model.js';
import type { DomainWorkerExecutionParams } from './domain-worker.model.js';

/** Inputs for the shared model/tool loop before domain-specific post-processing. */
export interface DomainWorkerExecutorParams extends DomainWorkerExecutionParams {
  /** Resolved worker definition and execution limits. */
  readonly definition: DomainDefinition;
  /** Effective enabled tools resolved by the owning domain. */
  readonly enabledToolNames: NonNullable<DomainDefinition['tools']>;
  /** Fully built domain-scoped worker prompt. */
  readonly prompt: string;
}

/** Raw application-only execution data retained beside the public domain output. */
export interface DomainWorkerExecutionResult {
  /** All model tool results in execution order, including domain post-processing later. */
  readonly toolResults: ToolResult[];
  /** Optional model text, never treated as the public response by a domain worker. */
  readonly text: string;
  /** Provider-neutral model usage for the worker call. */
  readonly usage: DomainUsage;
}
