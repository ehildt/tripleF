import type { HarnessJobPayload } from '../../dtos/harness-job.dto.js';

import type { ExecutableToolName } from './domain-definition.model.js';

/** Request settings that can affect domain activation without exposing HarnessContext. */
export interface DomainAvailabilityRequest {
  /** Optional user/integration filters supplied with the current request. */
  readonly filters?: HarnessJobPayload['filters'];
  /** Whether the selected model passed the request's vision capability probe. */
  readonly visionAvailable?: boolean;
  /** Whether the request has attached visual work requiring Vision routing. */
  readonly hasAttachments?: boolean;
}

/** Effective domain availability and tool names for one request. */
export interface DomainAvailability {
  /** Whether the domain may be advertised or activated by its declared rules. */
  readonly enabled: boolean;
  /** Enabled domain-owned and explicitly inherited tools. */
  readonly toolNames: readonly ExecutableToolName[];
  /** Optional subscription gate; defaults to the general enabled state. */
  readonly subscriptionEnabled?: boolean;
  /** Stable diagnostic reason when availability is restricted. */
  readonly reason?: 'disabled' | 'missing-credentials' | 'pending-migration';
}
