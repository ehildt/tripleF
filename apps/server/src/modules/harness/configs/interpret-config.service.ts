import { Injectable } from '@nestjs/common';
import { CacheReturnValue } from '@triplef/config-factory/cache-return-value';
import { z } from 'zod';

import { InterpretConfigAdapter } from './interpret-config.adapter.js';
import {
  MAX_INTERPRET_MAX_ATTEMPTS,
  MIN_INTERPRET_MAX_ATTEMPTS,
} from './interpret-config.constant.js';
import type { InterpretConfig } from './interpret-config.service.types.js';

const schema = z.strictObject({
  maxAttempts: z
    .number()
    .int()
    .min(MIN_INTERPRET_MAX_ATTEMPTS)
    .max(MAX_INTERPRET_MAX_ATTEMPTS),
});

@Injectable()
export class InterpretConfigService {
  @CacheReturnValue(schema)
  get config(): InterpretConfig {
    return InterpretConfigAdapter();
  }
}
