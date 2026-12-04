import { formatDistanceToNow } from 'date-fns';
import { de } from 'date-fns/locale/de';
import { enUS } from 'date-fns/locale/en-US';

import { getTemporaryConversationExpiry } from '@/stores/chat/conversation/helpers/get-temporary-conversation-expiry.helper';

/**
 * Format a temporary conversation's expiry in the active UI locale, based on
 * the configured retention window (in minutes).
 * Example: "expires in 3 days"
 */
export function formatConversationExpiry(
  updatedAt: number,
  retentionMinutes: number,
  expiresAt?: number,
  locale: string = 'en',
): string {
  return formatDistanceToNow(
    getTemporaryConversationExpiry({ updatedAt, expiresAt }, retentionMinutes),
    { addSuffix: true, locale: locale === 'de' ? de : enUS },
  );
}
