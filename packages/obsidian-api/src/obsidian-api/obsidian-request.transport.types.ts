/** HTTP methods used by the Obsidian Local REST API transport. */
export type ObsidianHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** One outbound request to the configured Obsidian API. */
export interface ObsidianRequestOptions {
  /** HTTP method sent to the plugin. */
  method: ObsidianHttpMethod;
  /** Encoded absolute API path, without the configured base URL. */
  path: string;
  /** Optional URL query parameters. */
  query?: Record<string, string | number | boolean | undefined>;
  /** Optional HTTP request headers. */
  headers?: Record<string, string>;
  /** Optional serialized request body. */
  body?: string;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
  /** Consume without retaining a response body (Markdown Patch returns the note). */
  discardBody?: boolean;
  /** Maximum retained response size in bytes. */
  maxResponseBytes?: number;
}

/** Bounded HTTP response returned by the request transport. */
export interface ObsidianResponse {
  /** Upstream HTTP status code. */
  status: number;
  /** Normalized response headers. */
  headers: Record<string, string | string[] | undefined>;
  /** Retained response body, or an empty string when discarded. */
  body: string;
}
