import type { HarnessDomainRun } from '../../../../generated/prisma/client.js';

/** Inputs for rebuilding one parent context from durable request state. */
export interface RestoreDurableParentContextParams {
  /** Current durable root, including its normalized original parent payload. */
  run: HarnessDomainRun;
  /** Existing queue payload used only to backfill pre-persistence runs. */
  fallbackPayload?: unknown;
  /** Compact child values available through the normal BullMQ result path. */
  receipts?: readonly unknown[];
}
