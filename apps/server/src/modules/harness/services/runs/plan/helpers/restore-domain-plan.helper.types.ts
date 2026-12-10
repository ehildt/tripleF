import type {
  HarnessDomainDependency,
  HarnessDomainSubscription,
  HarnessDomainUnit,
} from '../../../../../../generated/prisma/client.js';

/** Persisted unit columns needed to reconstruct the immutable plan. */
type PersistedDomainPlanUnit = Pick<
  HarnessDomainUnit,
  | 'unitId'
  | 'domain'
  | 'task'
  | 'input'
  | 'position'
  | 'required'
  | 'activation'
>;

/** Persisted dependency columns needed to reconstruct unit ordering. */
type PersistedDomainPlanDependency = Pick<
  HarnessDomainDependency,
  'producerUnitId' | 'consumerUnitId' | 'required'
>;

/** Persisted subscription columns needed to restore exact-version routes. */
type PersistedDomainPlanSubscription = Pick<
  HarnessDomainSubscription,
  | 'subscriptionId'
  | 'producerUnitId'
  | 'consumerUnitId'
  | 'outputType'
  | 'schemaVersion'
  | 'activation'
  | 'active'
>;

/** Complete persisted topology used by deterministic plan restoration. */
export interface RestoreDomainPlanParams {
  /** Units in any storage order; restoration sorts by plan position. */
  readonly units: readonly PersistedDomainPlanUnit[];
  /** Normalized producer/consumer edges. */
  readonly dependencies: readonly PersistedDomainPlanDependency[];
  /** Request-scoped output subscriptions. */
  readonly subscriptions: readonly PersistedDomainPlanSubscription[];
}
