import { Injectable } from '@nestjs/common';
import { BullMQConfigSchema } from '@triplef/bullmq';
import { CacheReturnValue } from '@triplef/config-factory/cache-return-value';
import { z } from 'zod';

import { QueueConfig, QueueConfigAdapter } from './queue-config.adapter.js';

const QueueConfigSchema = z.strictObject({
  ...BullMQConfigSchema.shape,
  failedJobRetryDelayMs: z.number().int().min(0).optional(),
  failedJobReinstateBatchSize: z.number().int().min(1).optional(),
});

@Injectable()
export class QueueConfigService {
  @CacheReturnValue(QueueConfigSchema)
  get config(): QueueConfig {
    return QueueConfigAdapter();
  }
}
