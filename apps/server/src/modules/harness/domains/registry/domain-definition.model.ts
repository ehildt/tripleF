import type {
  ENCYCLOPEDIA_TOOL_NAMES,
  MEMORY_TOOL_NAMES,
  ToolName,
} from '@triplef/agent/schemas';

import type { DomainCapability } from '../../helpers/planning/domain-capability.model.js';
import type { AssistantId } from '../../services/engine/harness-step.types.js';

/** Every real built-in tool name available to domain-owned or inherited selection. */
export type ExecutableToolName =
  | ToolName
  | (typeof ENCYCLOPEDIA_TOOL_NAMES)[number]
  | (typeof MEMORY_TOOL_NAMES)[number];

/** Model-loop and local-resource limits declared by one domain. */
interface DomainExecutionPolicy {
  /** Maximum model/tool round-trips for one execution unit. */
  readonly maxSteps: number;
  /** Whether later durable execution may run independent units concurrently. */
  readonly parallelEligible: boolean;
  /** Optional SDK tool concurrency; 1 enforces sequential tool side effects. */
  readonly toolCallConcurrency?: number;
}

/** External mutation policy enforced by domain-owned tool selection. */
interface DomainSideEffectPolicy {
  /** Whether the domain is read-only, write-capable, or mixes both operations. */
  readonly mode: 'read-only' | 'write' | 'mixed';
  /** Whether destructive tools are forbidden or require an explicit user task. */
  readonly destructive: 'forbidden' | 'explicit-only';
}

/** Complete server-owned domain definition; classifier prompts receive only its capability view. */
export interface DomainDefinition extends DomainCapability {
  /** Stable built-in or namespaced custom domain identifier. */
  readonly domain: AssistantId;
  /** Explicit assistant role used in prompts, diagnostics, and documentation. */
  readonly role: string;
  /** Tools implemented by this domain; omit when the domain owns no tools. */
  readonly tools?: readonly ExecutableToolName[];
  /** Shared tools this domain may receive when their own availability policy enables them. */
  readonly inheritedTools?: readonly ExecutableToolName[];
  /** Model-loop and local-resource execution limits. */
  readonly execution: DomainExecutionPolicy;
  /** External mutation and destructive-operation policy. */
  readonly sideEffects: DomainSideEffectPolicy;
}
