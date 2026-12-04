import { useNow, useTimeoutPoll } from '@vueuse/core';
import { computed } from 'vue';

import { calcTotalContextPercentage } from '@/components/chat/shared/helpers/calc-total-context-percentage.helper';
import { useLocale } from '@/i18n/composables/use-locale';
import type { Conversation } from '@/stores/chat/conversation/conversation.model';
import { getTemporaryRetentionState } from '@/stores/chat/conversation/helpers/get-temporary-retention-state.helper';

import type { ConversationItemPresentation } from '../conversation-item/ConversationItem.types';
import type { ConversationListProps } from '../ConversationList.types';
import { formatContextUsagePercent } from '../helpers/format-context-usage-percent.helper';
import { formatConversationExpiry } from '../helpers/format-conversation-expiry.helper';
import type { ConversationListControls } from './use-conversation-list.types';

/** Own the list's clock, locale, sorting, and item presentation mapping. */
export function useConversationList(
  props: ConversationListProps,
): ConversationListControls {
  const { locale } = useLocale();
  const now = useNow({
    scheduler: (update) => useTimeoutPoll(update, 60_000),
  });

  const conversationsSortedByUpdated = computed(() =>
    [...props.conversations].sort((a, b) => b.updatedAt - a.updatedAt),
  );

  function getConversationItemProps(
    conversation: Conversation,
  ): ConversationItemPresentation {
    const retentionState = getTemporaryRetentionState(
      conversation,
      props.temporaryRetentionMinutes,
      now.value.getTime(),
    );
    return {
      title: conversation.title,
      type: conversation.type,
      event: conversation.event,
      roomId: conversation.roomId,
      contextUsagePercent: formatContextUsagePercent(
        calcTotalContextPercentage(
          conversation.exchanges,
          conversation.numCtx,
        ) ?? conversation.contextUsagePercent,
      ),
      isWarning: retentionState === 'warning',
      isLocked: retentionState === 'locked' || retentionState === 'prunable',
      canExtendRetention:
        conversation.type === 'temporary' && retentionState !== 'active',
      expiresLabel: formatConversationExpiry(
        conversation.updatedAt,
        props.temporaryRetentionMinutes,
        conversation.expiresAt,
        locale.value,
      ),
    };
  }

  return { conversationsSortedByUpdated, getConversationItemProps };
}
