import { getNumberEnv } from '@triplef/helpers/get-number-env';

import { DEFAULT_INTERPRET_MAX_ATTEMPTS } from './interpret-config.constant.js';
import type { InterpretConfig } from './interpret-config.service.types.js';

/** Resolve interpretation limits from the server environment. */
export function InterpretConfigAdapter(env = process.env): InterpretConfig {
  return {
    maxAttempts: getNumberEnv(
      env.HARNESS_INTERPRET_MAX_ATTEMPTS,
      DEFAULT_INTERPRET_MAX_ATTEMPTS,
    ) as number,
  };
}
