import type { HarnessDomainUnit } from '../../../../generated/prisma/client.js';
import type { HarnessDomainUnitExecutionSnapshot } from '../execution/durable/domain-unit-execution-snapshot.schema.js';

import type {
  CommitHarnessDomainOutputParams,
  CommitHarnessDomainOutputResult,
} from './output-commit.service.types.js';

/** Additional producer-completion state committed with durable output. */
export interface CommitHarnessDomainUnitCompletionParams extends CommitHarnessDomainOutputParams {
  /** Current one-based run attempt fenced with the root identity. */
  attempt: number;
  /** Current BullMQ child execution attempt fenced with the producer write. */
  executionAttempt: number;
  /** Validated internal execution projection without binary buffers. */
  snapshot: HarnessDomainUnitExecutionSnapshot;
}

/** Atomic output commit plus the restored durable producer unit. */
export interface CommitHarnessDomainUnitCompletionResult extends CommitHarnessDomainOutputResult {
  /** Producer unit after its guarded done transition. */
  unit: HarnessDomainUnit;
}
