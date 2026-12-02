import type { ENCYCLOPEDIA_TOOL_NAMES, ToolName } from '@triplef/agent/schemas';

/** Always-on knowledge-base tools absent from the classifier-visible ToolName union. */
export type AlwaysOnToolName = (typeof ENCYCLOPEDIA_TOOL_NAMES)[number];

/** Every tool name the execute-phase registry can select at runtime. */
export type ExecutableToolName = ToolName | AlwaysOnToolName;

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
