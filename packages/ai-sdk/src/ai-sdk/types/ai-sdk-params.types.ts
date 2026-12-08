import type { JSONValue, TimeoutConfiguration, ToolSet } from 'ai';

import type { InputMessage } from './ai-sdk-messages.types.ts';

/** A single tool invocation captured from a model step. */
export type ToolResult = {
  /** Registered name of the invoked tool. */
  toolName: string;
  /** Unmodified result returned by the tool implementation. */
  result: unknown;
};

/** Provider-specific options passed through to the model provider. */
export type ProviderOptions = Record<string, Record<string, JSONValue>>;

/** Parameters for one streaming chat call. */
export type StreamChatParams = {
  /** Application-resolved model identifier. */
  model: string;
  /** Messages supplied to the provider. */
  messages: InputMessage[];
  /** Optional tools available during streaming. */
  tools?: ToolSet;
  /** Optional total, step, or tool timeout policy. */
  timeout?: TimeoutConfiguration<any>;
  /** Optional cooperative cancellation signal. */
  abortSignal?: AbortSignal;
  /** Whether text deltas should use the SDK's smooth-stream transform. */
  smoothStream?: boolean;
  /** Provider-specific generation and model options. */
  providerOptions?: ProviderOptions;
};

/** Parameters for one non-streaming chat call. */
export type GenerateChatParams = {
  /** Application-resolved model identifier. */
  model: string;
  /** Messages supplied to the provider. */
  messages: InputMessage[];
  /** Optional tools available during generation. */
  tools?: ToolSet;
  /** Optional total, step, or tool timeout policy. */
  timeout?: TimeoutConfiguration<any>;
  /** Optional cooperative cancellation signal. */
  abortSignal?: AbortSignal;
  /** Provider-specific generation and model options. */
  providerOptions?: ProviderOptions;
};

/** Parameters for one bounded model/tool generation loop. */
export type GenerateWithToolsParams = {
  /** Application-resolved model identifier. */
  model: string;
  /** Messages supplied to the provider. */
  messages: InputMessage[];
  /** Tool implementations supplied to the model loop. */
  tools: ToolSet;
  /**
   * Max generate⇄tool round-trips. Browsing intents navigate, snapshot and
   * interact step by step, so they pass a higher budget than the single
   * round-trip searches use.
   */
  maxSteps?: number;
  /**
   * Tool-call enforcement. Defaults to 'required' (a tool call must happen in
   * every round). 'auto' lets the model decline when no tool call is
   * warranted — used by steps where the model judges whether to act, e.g. the
   * memory write step deciding if the turn produced anything durable.
   */
  toolChoice?: 'required' | 'auto';
  /** Names of tools visible to the model; omit to activate the supplied set. */
  activeTools?: readonly string[];
  /** Positive concurrency limit for SDK-executed calls; use 1 for sequential side effects. */
  toolCallConcurrency?: number;
  /** Optional total, step, or tool timeout policy. */
  timeout?: TimeoutConfiguration<any>;
  /** Optional cooperative cancellation signal forwarded to tools. */
  abortSignal?: AbortSignal;
  /** Observer invoked for every captured successful tool result. */
  onToolResult?: (toolResult: ToolResult) => void;
  /** Provider-specific generation and model options. */
  providerOptions?: ProviderOptions;
};

/** Token usage aggregated by the SDK for a completed tool-model call. */
interface GenerateWithToolsUsage {
  /** Optional provider-reported input token count. */
  inputTokens?: number;
  /** Optional provider-reported output token count. */
  outputTokens?: number;
}

/** Text, captured tool results, and usage returned by a tool-model call. */
export type GenerateWithToolsResult = {
  /** Final text generated after the completed model/tool loop. */
  text: string;
  /** Unmodified tool results captured across model steps. */
  toolResults: ToolResult[];
  /** Optional provider-neutral usage reported by the model. */
  usage?: GenerateWithToolsUsage;
};
