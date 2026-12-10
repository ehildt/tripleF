import type { CompiledDomainPlan } from '../../../helpers/planning/compile-domain-plan.helper.types.js';
import type { DomainRegistrySnapshot } from '../../registry/domain-registry.service.types.js';

/** Inputs for optionally routing the successful parent response to Obsidian. */
export interface RouteObsidianAssistantResponseParams {
  /** Logical request identity used by deterministic unit and subscription IDs. */
  readonly requestId: string;
  /** Whether this conversation explicitly enabled automatic Obsidian curation. */
  readonly autoSave: boolean;
  /** Whether interpretation requires clarification instead of producing a response. */
  readonly clarification: boolean;
  /** Current server-compiled plan after attachment routing. */
  readonly plan: CompiledDomainPlan;
  /** Effective request-local definitions and availability for all registered domains. */
  readonly registry: DomainRegistrySnapshot;
}
