import { TLS_ERROR_CODES } from './obsidian-client-error.constant.js';
import type { ObsidianErrorCandidate, ObsidianErrorCode } from './obsidian-client-error.types.js';

/** Normalized Obsidian transport, protocol, and validation failure. */
export class ObsidianClientError extends Error {
  constructor(
    public readonly code: ObsidianErrorCode,
    message: string,
    public readonly status?: number,
    public readonly path?: string,
  ) {
    super(message);
    this.name = 'ObsidianClientError';
  }

  static from(error: unknown, path?: string): ObsidianClientError {
    if (error instanceof ObsidianClientError) return error;
    const candidate = error as ObsidianErrorCandidate;
    const code = typeof candidate?.code === 'string' ? candidate.code : '';
    const message = typeof candidate?.message === 'string' ? candidate.message : String(error);
    if (/invalid url/i.test(message)) {
      return new ObsidianClientError('invalid_input', 'Obsidian base URL is invalid', undefined, path);
    }
    if (code === 'ETIMEDOUT' || code === 'ESOCKETTIMEDOUT') {
      return new ObsidianClientError('timeout', 'Obsidian request timed out', undefined, path);
    }
    if (TLS_ERROR_CODES.has(code) || /certificate|tls|altname/i.test(message)) {
      return new ObsidianClientError('tls_error', 'Obsidian TLS certificate validation failed', undefined, path);
    }
    return new ObsidianClientError('unreachable', 'Obsidian is unreachable', undefined, path);
  }
}
