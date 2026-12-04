import type { Conversation } from '../conversation.model';

/** Resolve an explicit extension deadline or the activity-based expiry. */
export function getTemporaryConversationExpiry(
  conversation: Pick<Conversation, 'updatedAt' | 'expiresAt'>,
  retentionMinutes: number,
): number {
  return (
    conversation.expiresAt ??
    conversation.updatedAt + Math.max(0, retentionMinutes) * 60 * 1000
  );
}
