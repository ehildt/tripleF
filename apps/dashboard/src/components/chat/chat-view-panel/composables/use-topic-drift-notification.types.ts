import type { ComputedRef } from 'vue';

import type { TopicDriftSuggestion } from '@/stores/chat/conversation/conversation.model';

import type { TopicDriftNotificationAction } from '../topic-drift-notification/TopicDriftNotification.types';

/** Active-conversation topic notification state and semantic action owner. */
export interface TopicDriftNotificationController {
  /** Pending suggestion for the active conversation, when one is visible. */
  pendingTopicDrift: ComputedRef<TopicDriftSuggestion | undefined>;
  /** Whether the visible suggestion is currently resolving. */
  isTopicDriftBusy: ComputedRef<boolean>;
  /** Execute the selected durable action for the visible suggestion. */
  resolveTopicDrift: (action: TopicDriftNotificationAction) => Promise<void>;
}
