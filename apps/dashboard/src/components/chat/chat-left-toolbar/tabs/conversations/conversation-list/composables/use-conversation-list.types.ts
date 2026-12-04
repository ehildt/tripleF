import type { ComputedRef } from 'vue';

import type { Conversation } from '@/stores/chat/conversation/conversation.model';

import type { ConversationItemPresentation } from '../conversation-item/ConversationItem.types';

export interface ConversationListControls {
  /** Conversations sorted by most recent activity first. */
  conversationsSortedByUpdated: ComputedRef<Conversation[]>;
  /** Map one domain record to the item's complete presentational contract. */
  getConversationItemProps: (
    conversation: Conversation,
  ) => ConversationItemPresentation;
}
