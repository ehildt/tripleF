import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useConversationCatalog } from '@/components/chat/composables/use-conversation-catalog';
import { useConversationStore } from '@/stores/chat/conversation/conversation.store';

import { useExchangeActions } from './use-exchange-actions';

const submit = vi.hoisted(() => vi.fn(async () => undefined));
const deleteExchangeAndPrune = vi.hoisted(() => vi.fn(async () => true));

vi.mock('@/components/chat/composables/use-submit', () => ({
  useSubmit: () => ({ submit }),
}));
vi.mock('@/components/chat/composables/use-conversation-exchanges', () => ({
  useConversationExchanges: () => ({ deleteExchangeAndPrune }),
}));
vi.mock('@/components/chat/composables/use-conversation-persistence', () => ({
  useConversationPersistence: () => ({ persistConversation: vi.fn() }),
}));

describe('useExchangeActions', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    submit.mockClear();
    deleteExchangeAndPrune.mockClear();
    deleteExchangeAndPrune.mockResolvedValue(true);
  });

  describe('retryExchange', () => {
    it('does nothing when no conversation is active', async () => {
      const { retryExchange } = useExchangeActions();

      await retryExchange('any-id');

      expect(submit).not.toHaveBeenCalled();
    });

    it('replays the user message after the old pair is deleted', async () => {
      const conversationStore = useConversationStore();
      const conversation = useConversationCatalog().createNewConversation();
      conversationStore.addExchange(
        conversation.id,
        {
          role: 'user',
          content: 'Hi there',
          status: 'done',
        },
        'New chat',
      );
      conversationStore.addExchange(
        conversation.id,
        {
          role: 'assistant',
          content: 'Hello back',
          status: 'done',
        },
        'New chat',
      );
      const assistantId = conversation.exchanges[1].id;

      const { retryExchange } = useExchangeActions();

      await retryExchange(assistantId);

      expect(deleteExchangeAndPrune).toHaveBeenCalledWith(
        conversation.id,
        conversation.exchanges[0].id,
      );
      expect(submit).toHaveBeenCalledWith('Hi there', { isRetry: true });
    });

    it('does not retry when the old pair could not be deleted', async () => {
      const conversationStore = useConversationStore();
      const conversation = useConversationCatalog().createNewConversation();
      const user = conversationStore.addExchange(
        conversation.id,
        { role: 'user', content: 'Keep this', status: 'done' },
        'New chat',
      )!;
      const assistant = conversationStore.addExchange(
        conversation.id,
        { role: 'assistant', content: 'Response', status: 'done' },
        'New chat',
      )!;
      deleteExchangeAndPrune.mockResolvedValue(false);

      await useExchangeActions().retryExchange(assistant.id);

      expect(deleteExchangeAndPrune).toHaveBeenCalledWith(
        conversation.id,
        user.id,
      );
      expect(submit).not.toHaveBeenCalled();
    });
  });
});
