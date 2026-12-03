import { Injectable } from '@nestjs/common';
import { CacheReturnValue } from '@triplef/config-factory/cache-return-value';

import type { VectorDatabaseConfig } from '../models/vector-database-config.model.js';
import { VectorDatabaseConfigSchema } from '../schema/vector-database-config.schema.js';

import { VectorDatabaseConfigAdapter } from './vector-database-config.adapter.js';

@Injectable()
export class VectorDatabaseConfigService {
  @CacheReturnValue(VectorDatabaseConfigSchema)
  get config(): VectorDatabaseConfig {
    return VectorDatabaseConfigAdapter();
  }
}
