import type { HarnessJobPayload } from '../../dtos/harness-job.dto.js';

import type { HarnessTerminalRunStatus } from './resolve-harness-run-status.helper.types.js';

/** Identity required to start or resume the durable root run. */
export interface StartHarnessDomainRunParams {
  /** Logical request identity and run primary key. */
  requestId: string;
  /** Technical BullMQ root-job identity. */
  rootJobId: string;
  /** One-based BullMQ processing attempt, captured before execution. */
  attempt: number;
  /** Canonical parent-payload hash used to validate or invalidate checkpoints. */
  inputHash: string;
  /** Normalized original parent command retained for durable child reconstruction. */
  parentPayload: HarnessJobPayload;
}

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
