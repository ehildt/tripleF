import { BullMQConfig } from '@triplef/bullmq';
import { getBooleanEnv } from '@triplef/helpers/get-boolean-env';
import { getNumberEnv } from '@triplef/helpers/get-number-env';
import type { RedisOptions } from 'bullmq';

export interface ExtendedBullMQConfig extends BullMQConfig {
  connection: RedisOptions;
  defaultJobOptions: BullMQConfig['defaultJobOptions'] & {
    backoff: { type: 'exponential' | 'fixed'; delay: number };
  };
  failedJobRetryDelayMs: number;
  failedJobReinstateBatchSize: number;
}

export function BullMQConfigAdapter(env = process.env): ExtendedBullMQConfig {
  const connection: RedisOptions = {
    host: env.QUEUE_HOST,
    port: getNumberEnv(env.QUEUE_PORT, 6379) as number,
    username: env.QUEUE_USERNAME,
    password: env.QUEUE_PASSWORD,
    connectTimeout: getNumberEnv(env.QUEUE_CONNECT_TIMEOUT, 30000) as number,
    commandTimeout: getNumberEnv(env.QUEUE_COMMAND_TIMEOUT, 30000) as number,
  };

  if (getBooleanEnv(env.QUEUE_USE_TLS, false)) {
    connection.tls = {
      rejectUnauthorized: getBooleanEnv(
        env.QUEUE_TLS_REJECT_UNAUTHORIZED,
        true,
      )!,
      cert: env.QUEUE_TLS_CERT || undefined,
      key: env.QUEUE_TLS_KEY || undefined,
      ca: env.QUEUE_TLS_CA || undefined,
      passphrase: env.QUEUE_TLS_PASSPHRASE || undefined,
    };
  }

  return {
    defaultJobOptions: {
      delay: getNumberEnv(env.QUEUE_JOB_DELAY, 0) as number,
      lifo: getBooleanEnv(env.QUEUE_JOB_LIFO, false)!,
      priority: getNumberEnv(env.QUEUE_JOB_PRIORITY, 1) as number,
      attempts: getNumberEnv(env.QUEUE_JOB_ATTEMPTS, 3) as number,
      stackTraceLimit: getNumberEnv(
        env.QUEUE_JOB_STACK_TRACE_LIMIT,
        10,
      ) as number,
      backoff: {
        type: (env.QUEUE_BACKOFF_TYPE || 'exponential') as
          'exponential' | 'fixed',
        delay: getNumberEnv(env.QUEUE_BACKOFF_DELAY, 10000) as number,
      },
      removeOnComplete: { count: 1, age: 0 },
      removeOnFail: { count: 1, age: 0 },
    },
    connection,
    failedJobRetryDelayMs: getNumberEnv(
      env.FAILED_JOB_RETRY_DELAY_MS,
      300_000,
    ) as number,
    failedJobReinstateBatchSize: getNumberEnv(
      env.FAILED_JOB_REINSTATE_BATCH_SIZE,
      10,
    ) as number,
  };
}
