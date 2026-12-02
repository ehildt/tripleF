/** Stable non-sensitive failure codes returned by Obsidian clients and tools. */
export type ObsidianErrorCode =
  | 'disabled'
  | 'invalid_input'
  | 'invalid_path'
  | 'not_found'
  | 'already_exists'
  | 'revision_conflict'
  | 'unauthorized'
  | 'forbidden'
  | 'unsupported_version'
  | 'timeout'
  | 'unreachable'
  | 'tls_error'
  | 'response_too_large'
  | 'invalid_response'
  | 'http_error';

/** Structured safe-to-display Obsidian operation failure. */
export interface ObsidianErrorResult {
  /** Indicates a failed operation. */
  ok: false;
  /** Stable failure category. */
  code: ObsidianErrorCode;
  /** Sanitized user-facing failure message. */
  message: string;
  /** Vault-relative path involved in the failure, when applicable. */
  path?: string;
  /** Upstream HTTP status, when a response was received. */
  status?: number;
}

/** Unknown error fields inspected while normalizing transport failures. */
export interface ObsidianErrorCandidate {
  /** Runtime or Node error code, when available. */
  code?: unknown;
  /** Human-readable upstream error message, when available. */
  message?: unknown;
}
