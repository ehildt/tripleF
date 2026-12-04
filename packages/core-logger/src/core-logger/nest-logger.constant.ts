import type { LogLevel } from '@nestjs/common';
import type { Level } from 'pino';

/** NestJS log levels ordered from most to least verbose. */
export const NEST_LOG_LEVELS: LogLevel[] = ['verbose', 'debug', 'log', 'warn', 'error', 'fatal'];

/** Maps a NestJS log level to the Pino threshold that enables it. */
export const NEST_TO_PINO_LEVEL: Record<LogLevel, Level> = {
  verbose: 'trace',
  debug: 'debug',
  log: 'info',
  warn: 'warn',
  error: 'error',
  fatal: 'fatal',
};
