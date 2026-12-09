import type { DomainUsage } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';
import type { InputMessage } from '@triplef/ai-sdk';
import type { ToolSet } from 'ai';

import type { DomainDefinition } from './domain-definition.model.js';
import type { DomainWorkerExecutionParams } from './domain-worker.model.js';

/** Inputs for the shared model/tool loop before domain-specific post-processing. */
export interface DomainWorkerExecutorParams extends DomainWorkerExecutionParams {
  /** Resolved worker definition and execution limits. */
  readonly definition: DomainDefinition;
  /** Executable tools constructed by the owning domain provider. */
  readonly tools: ToolSet;
  /** Fully built domain-scoped worker prompt; defaults to one user message. */
  readonly prompt?: string;
  /** Optional prebuilt isolated messages for workers with domain-specific history/policy. */
  readonly messages?: InputMessage[];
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
