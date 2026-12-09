import type {
  HarnessDomainHandoff,
  HarnessDomainSubscription,
} from '../../../../../generated/prisma/client.js';

/** One exact-version output reference joined to a declared consumer edge. */
export interface RecordDomainDependencyParams {
  /** Active request-scoped subscription selected by output dispatch. */
  subscription: HarnessDomainSubscription;
  /** Validated, unexpired producer handoff. */
  handoff: HarnessDomainHandoff;
  /** Current root generation carried by the dispatch command. */
  rootJobId: string;
}
