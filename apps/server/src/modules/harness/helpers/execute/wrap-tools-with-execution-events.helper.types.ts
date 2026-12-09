import type { ToolCategory } from '../tools/resolve-tool-category.helper.types.js';

/** Public lifecycle event emitted around one tool execution. */
export type ToolExecutionEvent = {
  /** Registry name of the executed tool. */
  name: string;
  /** UI activity category associated with the tool. */
  category: ToolCategory;
  /** Public search text or URL used to correlate execution events. */
  query?: string;
  /** Redacted tool input safe to expose to the client. */
  input?: unknown;
  /** Current point in the tool execution lifecycle. */
  status: 'start' | 'done' | 'error';
  /** Request-local unit executing the tool, when domain-scoped. */
  unitId?: string;
  /** Stable public domain executing the tool, when domain-scoped. */
  domain?: string;
};

/** Receives synchronous notifications around tool execution. */
export type ToolExecutionEventHandler = (event: ToolExecutionEvent) => void;
