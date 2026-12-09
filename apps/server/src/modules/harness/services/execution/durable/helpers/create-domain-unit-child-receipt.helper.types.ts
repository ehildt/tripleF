import type { DomainUnitExecutionRecord } from '../../domain-execution-record.model.js';

/** Parameters for one compact direct-to-parent child completion receipt. */
export interface CreateDomainUnitChildReceiptParams {
  /** Originating request identity. */
  requestId: string;
  /** Current BullMQ root identity. */
  rootJobId: string;
  /** Successful internal execution and its reference-only event. */
  record: DomainUnitExecutionRecord;
}
