import type {
  Conversation,
  TemporaryRetentionState,
} from '../conversation.model';
import { TEMPORARY_WARNING_WINDOW_MS } from '../temporary-conversation-retention.constant';
import { getTemporaryConversationExpiry } from './get-temporary-conversation-expiry.helper';
import { isTemporaryConversationExpired } from './is-temporary-conversation-expired.helper';

/** Resolve the display and bootstrap-retention state at one point in time. */
export function getTemporaryRetentionState(
  conversation: Pick<
    Conversation,
    'type' | 'updatedAt' | 'expiresAt' | 'graceExpiresAt'
  >,
  retentionMinutes: number,
  nowMs: number,
): TemporaryRetentionState {
  if (conversation.type === 'persistent') return 'active';

  if (conversation.graceExpiresAt !== undefined)
    return nowMs >= conversation.graceExpiresAt ? 'prunable' : 'locked';

  const expired =
    conversation.expiresAt !== undefined
      ? nowMs > conversation.expiresAt
      : isTemporaryConversationExpired(
          conversation.type,
          conversation.updatedAt,
          nowMs,
          Math.max(0, retentionMinutes) * 60 * 1000,
        );

  if (expired) return 'locked';

  const expiresAt = getTemporaryConversationExpiry(
    conversation,
    retentionMinutes,
  );

  return expiresAt - nowMs <= TEMPORARY_WARNING_WINDOW_MS
    ? 'warning'
    : 'active';
}
