import type { CompiledDomainUnit } from '../../../../helpers/planning/compile-domain-plan.helper.types.js';

/** Logical identity used to derive one deterministic BullMQ child-job ID. */
export interface CreateDomainUnitChildJobIdParams {
  /** Originating request identity; never the BullMQ job name. */
  requestId: string;
  /** Current root generation; fresh edited roots cannot reuse retained child jobs. */
  rootJobId: string;
  /** Request-local execution-unit identity. */
  unitId: CompiledDomainUnit['id'];
  /** Server-owned activation source for this unit invocation. */
  activation: CompiledDomainUnit['activation'];
}
