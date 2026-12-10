import type { Conversation } from '../conversation.model';
import { inferConversationTitle } from './infer-conversation-title.helper';

/** Accept the pre-turn title or the legacy prompt-derived first-turn title. */
export function matchesConversationSourceTitle(
  conversation: Conversation,
  sourceTitle: string,
  requestId: string,
): boolean {
  if (conversation.discardedRequestIds?.includes(requestId)) return false;
  if (conversation.title === sourceTitle) return true;

  const request = conversation.exchanges.find(
    (exchange) => exchange.role === 'user' && exchange.requestId === requestId,
  );
  if (!request) return false;

  return (
    conversation.title ===
    inferConversationTitle(sourceTitle, request.content, sourceTitle)
  );
}
