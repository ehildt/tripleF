import type { IntentResult } from '@triplef/agent/schemas';

import type { HarnessJobPayload } from '../../dtos/harness-job.dto.js';

/** Inputs for server-owned conversation metadata eligibility. */
export interface ApplyConversationMetadataPolicyParams {
  /** Schema-validated classifier output to normalize in place. */
  intent: IntentResult;
  /** Trusted request state supplied before the turn was seeded. */
  filters?: HarnessJobPayload['filters'];
}
