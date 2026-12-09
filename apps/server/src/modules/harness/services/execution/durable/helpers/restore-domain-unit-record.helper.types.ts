import type {
  HarnessDomainHandoff,
  HarnessDomainUnit,
} from '../../../../../../generated/prisma/client.js';
import type { DomainDefinition } from '../../../../domains/registry/domain-definition.model.js';
import type { HarnessDomainUnitChildReceipt } from '../domain-unit-child-receipt.schema.js';

/** Persisted unit columns required to restore one successful execution. */
type RestorableHarnessDomainUnit = Pick<
  HarnessDomainUnit,
  'unitId' | 'domain' | 'state' | 'outputRef' | 'executionResult'
>;

/** Durable handoff columns required for exact producer/payload validation. */
type RestorableHarnessDomainHandoff = Pick<
  HarnessDomainHandoff,
  | 'requestId'
  | 'producerUnitId'
  | 'producerDomain'
  | 'outputType'
  | 'schemaVersion'
  | 'outputRef'
  | 'payload'
>;

/** Inputs for pure reconstruction of one durable domain execution record. */
export interface RestoreDomainUnitRecordParams {
  /** Authoritative request identity. */
  readonly requestId: string;
  /** Persisted successful unit state and internal snapshot. */
  readonly unit: RestorableHarnessDomainUnit;
  /** Unexpired public handoff loaded by output reference. */
  readonly handoff: RestorableHarnessDomainHandoff;
  /** Registered producer definition containing the exact output descriptor. */
  readonly definition: DomainDefinition;
  /** Optional direct child receipt used as a lookup hint. */
  readonly receipt?: HarnessDomainUnitChildReceipt;
}
