/** Content and optional usage returned by either terminal response path. */
export interface TerminalResponseResult {
  /** Validated response text, usually serialized template JSON. */
  content: string;
  /** Parsed response data before the parent's final media guards. */
  data?: Record<string, unknown>;
  /** Model input tokens when a response model was invoked. */
  inputTokens?: number;
  /** Model output tokens when a response model was invoked. */
  outputTokens?: number;
}
