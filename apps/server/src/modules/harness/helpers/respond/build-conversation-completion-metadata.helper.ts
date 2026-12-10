import type {
  BuildConversationCompletionMetadataParams,
  ConversationCompletionMetadata,
} from './build-conversation-completion-metadata.helper.types.js';

/** Project only policy-approved conversation metadata into the terminal event. */
export function buildConversationCompletionMetadata(
  params: BuildConversationCompletionMetadataParams,
): ConversationCompletionMetadata | undefined {
  const { intent, filters } = params;

  if (
    !intent ||
    (!intent.initialTitle && !intent.titleAction && !intent.topicDrift)
  )
    return undefined;

  return {
    sourceTitle: filters.conversationTitle ?? '',
    ...(intent.initialTitle ? { initialTitle: intent.initialTitle } : {}),
    ...(intent.titleAction ? { titleAction: intent.titleAction } : {}),
    ...(intent.topicDrift ? { topicDrift: intent.topicDrift } : {}),
  };
}
