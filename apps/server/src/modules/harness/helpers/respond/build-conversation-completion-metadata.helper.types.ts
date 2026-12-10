import type { IntentResult } from '@triplef/agent/schemas';

import type { HarnessJobPayload } from '../../dtos/harness-job.dto.js';

/** Non-executable conversation metadata forwarded with a successful turn. */
export interface ConversationCompletionMetadata {
  /** Title captured before the triggering turn was seeded. */
  sourceTitle: string;
  /** Model-authored title allowed only for a genuine first turn. */
  initialTitle?: string;
  /** Explicit exact or regenerated title requested by the user. */
  titleAction?: IntentResult['titleAction'];
  /** Confirmation-only new-topic suggestion. */
  topicDrift?: IntentResult['topicDrift'];
}

/** Inputs for the terminal metadata projection. */
export interface BuildConversationCompletionMetadataParams {
  /** Final policy-normalized interpretation. */
  intent?: IntentResult;
  /** Trusted request state captured before the turn. */
  filters: HarnessJobPayload['filters'];
}
