import type {
  HarnessDomainRun,
  Prisma,
} from '../../../../../generated/prisma/client.js';

import type { HarnessTerminalRunStatus } from './helpers/resolve-harness-run-status.helper.types.js';

/** Outcome of a root/attempt-guarded terminal transition. */
export type HarnessDomainRunFinishResult =
  | 'finished'
  | 'already-terminal'
  | 'superseded'
  | 'not-found'
  | 'unowned'
  | 'unfinalized';

/** Terminal state written after the current parent-owned response path. */
export interface FinishHarnessDomainRunParams {
  /** Logical request identity and run primary key. */
  requestId: string;
  /** Technical root-job identity guarded against stale completion. */
  rootJobId: string;
  /** Processing attempt guarded against stale completion. */
  attempt: number;
  /** Terminal run state derived from the parent outcome. */
  status: HarnessTerminalRunStatus;
}

/** Current identity for the dedicated completed-to-failed streaming correction. */
export type CorrectHarnessStreamingFailureParams = Omit<
  FinishHarnessDomainRunParams,
  'status'
>;

/** Failed-only terminal identity used by the atomic run/DLQ transaction. */
export type FailHarnessDomainRunParams = Omit<
  FinishHarnessDomainRunParams,
  'status'
> & {
  status: 'failed';
};

/** Transactional participant owned by the caller, with the locked run snapshot. */
export type RunFailureOperation<Result> = (
  transaction: Prisma.TransactionClient,
  run: HarnessDomainRun | null,
) => Promise<Result>;

/** Terminal transition plus the participant outcome committed with it. */
export interface HarnessDomainRunFailureResult<Result> {
  result: HarnessDomainRunFinishResult;
  outcome: Result | null;
}
