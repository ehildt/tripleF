import { Injectable } from '@nestjs/common';
import { CacheReturnValue } from '@triplef/config-factory/cache-return-value';

import {
  ObsidianConfig,
  ObsidianConfigAdapter,
  ObsidianConfigSchema,
} from './obsidian-config.adapter.js';

@Injectable()
export class ObsidianConfigService {
  @CacheReturnValue(ObsidianConfigSchema)
  get config(): ObsidianConfig {
    return ObsidianConfigAdapter();
  }
}
