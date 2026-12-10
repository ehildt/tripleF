import type { DatabaseConfig } from '../../database/configs/database-config.adapter.js';

/** Result of one event/API-triggered retention sweep. */
export interface DeadLetterCleanupResult {
  /** Total durable DLQ rows permanently erased across queues. */
  deleted: number;
  /** Retention policy applied to the three lifecycle stages. */
  stages: Pick<DatabaseConfig, 'failed' | 'cleared' | 'removed'>;
}
