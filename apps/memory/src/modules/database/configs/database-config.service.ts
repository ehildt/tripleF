import { Injectable } from '@nestjs/common';
import { CacheReturnValue } from '@triplef/config-factory/cache-return-value';

import {
  DatabaseConfigAdapter,
  DatabaseConfigSchema,
} from './database-config.adapter.js';

@Injectable()
export class DatabaseConfigService {
  @CacheReturnValue(DatabaseConfigSchema)
  get config() {
    return DatabaseConfigAdapter();
  }
}
