import type { Conversation } from '@/stores/chat/conversation/conversation.model';

export interface ConversationListProps {
  /** Conversations to render (the list sorts by recency). */
  conversations: readonly Conversation[];
  /** Id of the active conversation, highlighted in the list. */
  activeConversationId: string | null;
  /** Temporary-conversation retention used for expiry and warning state. */
  temporaryRetentionMinutes: number;
}
