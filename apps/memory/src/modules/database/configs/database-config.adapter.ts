import { getNumberEnv } from '@triplef/helpers/get-number-env';
import { z } from 'zod';

const stageConfigSchema = z.strictObject({
  retainAmount: z.number().int(),
  maxAgeMs: z.number().int(),
});

export const DatabaseConfigSchema = z.strictObject({
  url: z.url({ protocol: /^postgres(ql)?$/ }),
  failed: stageConfigSchema,
  cleared: stageConfigSchema,
  removed: stageConfigSchema,
});

/**
 * Validated database and dead-letter retention configuration. The current
 * URL contract is PostgreSQL-specific because persistence uses PrismaPg.
 */
export type DatabaseConfig = z.infer<typeof DatabaseConfigSchema>;

export function DatabaseConfigAdapter(env = process.env): DatabaseConfig {
  return {
    url: env.DATABASE_URL!,
    failed: {
      retainAmount: getNumberEnv(env.DLQ_FAILED_RETAIN, 100) as number,
      maxAgeMs: getNumberEnv(env.DLQ_FAILED_AGE_MS, 604_800_000) as number,
    },
    cleared: {
      retainAmount: getNumberEnv(env.DLQ_CLEARED_RETAIN, 100) as number,
      maxAgeMs: getNumberEnv(env.DLQ_CLEARED_AGE_MS, 2_592_000_000) as number,
    },
    removed: {
      retainAmount: getNumberEnv(env.DLQ_REMOVED_RETAIN, 0) as number,
      maxAgeMs: getNumberEnv(env.DLQ_REMOVED_AGE_MS, 86_400_000) as number,
    },
  };
}
