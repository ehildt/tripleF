import type {
  ConversationTopicDriftState,
  TopicDriftSuggestionStatus,
} from '../conversation.model';

const DISMISSED_FINGERPRINT_LIMIT = 20;

/** Return a new state with the matching suggestion resolved durably. */
export function resolveTopicDriftState(
  state: ConversationTopicDriftState | undefined,
  status: Exclude<TopicDriftSuggestionStatus, 'pending'>,
  suggestionId: string,
  resolvedAt: number,
): ConversationTopicDriftState | undefined {
  const suggestion = state?.suggestion;
  if (
    !suggestion ||
    suggestion.id !== suggestionId ||
    suggestion.status !== 'pending'
  ) {
    return state;
  }

  const dismissedFingerprints =
    status === 'dismissed'
      ? [
          ...(state?.dismissedFingerprints ?? []).filter(
            (fingerprint) => fingerprint !== suggestion.fingerprint,
          ),
          suggestion.fingerprint,
        ].slice(-DISMISSED_FINGERPRINT_LIMIT)
      : (state?.dismissedFingerprints ?? []);

  return {
    suggestion: { ...suggestion, status, resolvedAt },
    dismissedFingerprints,
  };
}
