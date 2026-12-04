import { Inject, Injectable } from '@nestjs/common';
import type { Level, Logger } from 'pino';

import { CORE_LOGGER_PINO } from './core-logger.constant.ts';
import type { CoreLogData } from './core-logger.service.types.ts';

/** Fields owned by the logger rather than by individual log calls. */
const RESERVED_LOG_FIELDS = ['context', 'service', 'level', 'time'];

/**
 * Context-first application logger backed by the module's shared Pino instance.
 * Every level accepts a context and one structured data object, producing the
 * same field semantics in pretty and JSON output.
 */
@Injectable()
export class CoreLoggerService {
  constructor(@Inject(CORE_LOGGER_PINO) private readonly logger: Logger) {}

  trace(context: string, data: CoreLogData): void {
    this.write('trace', context, data);
  }

  debug(context: string, data: CoreLogData): void {
    this.write('debug', context, data);
  }

  info(context: string, data: CoreLogData): void {
    this.write('info', context, data);
  }

  warn(context: string, data: CoreLogData): void {
    this.write('warn', context, data);
  }

  error(context: string, data: CoreLogData): void {
    this.write('error', context, data);
  }

  fatal(context: string, data: CoreLogData): void {
    this.write('fatal', context, data);
  }

  /** Reports whether the shared Pino instance currently emits the given level. */
  isLevelEnabled(level: Level | 'silent'): boolean {
    return this.logger.isLevelEnabled(level);
  }

  private write(method: Level, context: string, data: CoreLogData): void {
    const { msg, ...bindings } = data;

    // TypeScript rejects reserved fields at compile time. Deleting them from a
    // cloned bindings object also protects the output for JavaScript callers
    // without mutating the caller's data.
    for (const field of RESERVED_LOG_FIELDS) delete bindings[field];

    const logMethod = this.logger[method].bind(this.logger) as (
      fields: Record<string, unknown>,
      message: string,
    ) => void;
    logMethod({ ...bindings, context }, msg);
  }
}
