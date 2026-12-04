import type { ConversationType } from '@/stores/chat/conversation/conversation.model';

export interface ConversationItemProps {
  /** Display title shown for the conversation. */
  title: string;
  /** Storage type controlling the timer and storage-toggle presentation. */
  type: ConversationType;
  /** Socket event displayed when one is bound. */
  event: string;
  /** Socket room displayed when one is bound. */
  roomId: string;
  /** Whether this is the active conversation (un-dims the row). */
  isActive: boolean;
  /** Formatted context-usage percentage, or null when unknown. */
  contextUsagePercent: string | null;
  /** Whether the item is inside its final expiry-warning window. */
  isWarning: boolean;
  /** Whether the item is expired and inside its recovery grace state. */
  isLocked: boolean;
  /** Whether the temporary-retention extension action is available. */
  canExtendRetention: boolean;
  /** Expiry label for temporary conversations (shown in the storage tooltip). */
  expiresLabel?: string;
}

/** Item values mapped by the list; active selection stays with the list. */
export type ConversationItemPresentation = Omit<
  ConversationItemProps,
  'isActive'
>;
