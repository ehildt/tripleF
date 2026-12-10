import type { ConversationTopicDriftState } from '../conversation.model';

/** Remove a stale pending suggestion while retaining dismissal history. */
export function clearPendingTopicDrift(
  state: ConversationTopicDriftState | undefined,
): ConversationTopicDriftState | undefined {
  if (state?.suggestion?.status !== 'pending') return state;
  return {
    dismissedFingerprints: state.dismissedFingerprints,
  };
}
