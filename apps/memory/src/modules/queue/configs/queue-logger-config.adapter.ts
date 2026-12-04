import { getBooleanEnv } from '@triplef/helpers/get-boolean-env';
import type { LoggerOptions } from 'pino';

import {
  REDACT_CENSOR,
  REDACT_PATHS,
} from '../../../configs/redact-paths.constant.js';

/**
 * Builds the pino `LoggerOptions` for the BullMQ job logger from env.
 * Pretty-prints outside production (override with `QUEUE_LOG_PRETTY`) and
 * redacts secret-shaped fields. Pino's standard epoch-millis `time` field is
 * used unless timestamps are explicitly disabled.
 */
export function QueueLoggerConfigAdapter(env = process.env): LoggerOptions {
  const isProduction = env.NODE_ENV === 'production';
  const prettyEnabled = getBooleanEnv(env.QUEUE_LOG_PRETTY, !isProduction)!;
  return {
    level: env.LOG_LEVEL ?? env.QUEUE_LOG_LEVEL ?? env.LOGGER_LEVEL ?? 'info',
    base: { service: 'memory' },
    redact: { paths: REDACT_PATHS, censor: REDACT_CENSOR },
    timestamp: getBooleanEnv(env.QUEUE_LOG_TIMESTAMP_ENABLED, true)!,
    transport: prettyEnabled
      ? {
          target: env.QUEUE_LOG_TRANSPORT_TARGET || 'pino-pretty',
          options: {
            translateTime:
              env.QUEUE_LOG_TRANSPORT_TRANSLATE_TIME || 'yyyy-mm-dd HH:MM:ss.l',
            colorize: getBooleanEnv(env.QUEUE_LOG_TRANSPORT_COLORIZE, true)!,
            ignore: env.QUEUE_LOG_TRANSPORT_IGNORE || 'pid,hostname',
          },
        }
      : undefined,
  };
}
