import type {
  DomainUsage,
  VisionPdfPageResult,
  VisionTask,
} from '@triplef/agent/schemas';

/** Inputs for constructing one discriminated PDF Vision handoff. */
export interface CreateVisionPdfResultParams {
  /** Validated task containing the serializable source-page references. */
  readonly task: Extract<VisionTask, { operation: 'pdf-page' }>;
  /** Ordered page descriptions returned by deferred document execution. */
  readonly result: VisionPdfPageResult;
  /** Accumulated usage across sequential page calls. */
  readonly usage: DomainUsage;
}
