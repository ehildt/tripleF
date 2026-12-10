import type { HarnessJobPayload } from '../../../dtos/harness-job.dto.js';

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
