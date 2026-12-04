/**
 * Structured data accepted by every context-first CoreLoggerService level method.
 */
export interface CoreLogData {
  /** Additional fields serialized alongside the context and message. */
  [key: string]: unknown;

  /** Human-readable message emitted under Pino's `msg` field. */
  msg: string;

  /** Error serialized by Pino with its type, message, and stack preserved. */
  err?: Error;

  /** Reserved for the explicit first argument; per-data overrides are discarded. */
  context?: never;

  /** Reserved for the application-wide service identity in the Pino bindings. */
  service?: never;

  /** Reserved for Pino's numeric log level. */
  level?: never;

  /** Reserved for Pino's timestamp. */
  time?: never;
}
