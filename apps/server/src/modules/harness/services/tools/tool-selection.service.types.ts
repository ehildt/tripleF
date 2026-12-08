import type { ENCYCLOPEDIA_TOOL_NAMES } from '@triplef/agent/schemas';
import type { MemoryToolScope } from '@triplef/agent/tools';

import type {
  DomainDefinition,
  ExecutableToolName,
} from '../../domains/registry/domain-definition.model.js';

/** Always-on knowledge-base tools absent from the classifier-visible ToolName union. */
export type AlwaysOnToolName = (typeof ENCYCLOPEDIA_TOOL_NAMES)[number];

export interface DomainToolSelectionParams {
  /** Domain definition whose owned and inherited tools form the allowlist. */
  readonly definition: DomainDefinition;
  /** Effective enabled tools resolved by the owning domain. */
  readonly enabledToolNames: readonly ExecutableToolName[];
  /** Optional legacy notification callback retained for current tool factories. */
  readonly notify?: (event: string, data?: unknown) => void;
  /** Optional lifecycle observer applied to executable tools. */
  readonly onToolEvent?: ToolEventHandler;
  /** Enabled Vision variants, omitted for non-Vision workers. */
  readonly enabledVariants?: string[];
  /** Optional response language used by provider tools. */
  readonly defaultLang?: string;
  /** Explicit memory scope supplied only to scoped memory tools. */
  readonly memoryScope?: MemoryToolScope;
}

/** Lifecycle event emitted by a selected executable tool. */
interface SelectedToolEvent {
  /** Registry name of the executed tool. */
  name: string;
  /** Tool input supplied by the model. */
  input?: unknown;
  /** Current execution state reported to the client. */
  status: 'start' | 'done' | 'error' | 'compacting';
  /** Optional execution summary supplied on completion. */
  result?: unknown;
}

/** Receives lifecycle events emitted by selected tools. */
export type ToolEventHandler = (event: SelectedToolEvent) => void;
