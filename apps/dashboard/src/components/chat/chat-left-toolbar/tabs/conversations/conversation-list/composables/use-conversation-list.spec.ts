import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';

import { createConversation } from '@/stores/chat/conversation/factories/create-conversation.factory';

import type { ConversationListProps } from '../ConversationList.types';
import { useConversationList } from './use-conversation-list';

const locale = vi.hoisted(() => ({ value: 'en' }));

vi.mock('@/i18n/composables/use-locale', () => ({
  useLocale: () => ({ locale }),
}));

describe('useConversationList', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    locale.value = 'en';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sorts by activity and maps the selected language into item props', () => {
    const now = Date.now();
    const recent = createConversation('Recent', {
      conversationId: 'recent',
      expiresAt: now + 3 * 24 * 60 * 60 * 1000,
    });
    const older = createConversation('Older', { conversationId: 'older' });
    older.updatedAt = now - 1_000;
    const props: ConversationListProps = {
      conversations: [older, recent],
      activeConversationId: null,
      temporaryRetentionMinutes: 60,
    };
    const scope = effectScope();

    try {
      const controls = scope.run(() => useConversationList(props))!;
      expect(
        controls.conversationsSortedByUpdated.value.map(
          (conversation) => conversation.conversationId,
        ),
      ).toEqual(['recent', 'older']);
      expect(controls.getConversationItemProps(recent)).toMatchObject({
        title: 'Recent',
        type: 'temporary',
        isWarning: false,
        isLocked: false,
        canExtendRetention: false,
        expiresLabel: 'in 3 days',
      });

      locale.value = 'de';
      expect(controls.getConversationItemProps(recent).expiresLabel).toBe(
        'in 3 Tagen',
      );
    } finally {
      scope.stop();
    }
  });

  it('updates retention presentation as the polling clock passes expiry', async () => {
    const conversation = createConversation('Expiring');
    const props: ConversationListProps = {
      conversations: [conversation],
      activeConversationId: null,
      temporaryRetentionMinutes: 1,
    };
    const scope = effectScope();

    try {
      const controls = scope.run(() => useConversationList(props))!;
      expect(controls.getConversationItemProps(conversation)).toMatchObject({
        isWarning: true,
        isLocked: false,
        canExtendRetention: true,
      });

      await vi.advanceTimersByTimeAsync(121_000);
      expect(controls.getConversationItemProps(conversation)).toMatchObject({
        isWarning: false,
        isLocked: true,
        canExtendRetention: true,
      });
    } finally {
      scope.stop();
    }
  });
});
