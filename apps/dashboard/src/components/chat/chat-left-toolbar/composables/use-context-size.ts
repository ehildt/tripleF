import { computed } from 'vue';

import { useConversationCatalog } from '@/components/chat/composables/use-conversation-catalog';
import { useConversationConfiguration } from '@/components/chat/composables/use-conversation-configuration';
import { useConversationSession } from '@/components/chat/shared/composables/use-conversation-session';
import { useConversationStore } from '@/stores/chat/conversation/conversation.store';
import { useModelsStore } from '@/stores/models/models.store';

import { useSelectedModel } from './use-selected-model';

/**
 * The context-size (numCtx) selector for the toolbar's conversation menu:
 * the model-clamped option list, the active conversation's value, the
 * default, and the selection action (which clamps silently to the model's
 * context window). Derives from the conversation and models stores.
 */
export function useContextSize() {
  const conversationStore = useConversationStore();
  const conversationSession = useConversationSession();
  const catalog = useConversationCatalog();
  const configuration = useConversationConfiguration();
  const modelsStore = useModelsStore();
  const { selectedModelDetails } = useSelectedModel();

  const activeConversationId = computed(
    () => conversationSession.activeConversationId.value ?? '',
  );

  const activeConversation = computed(
    () => conversationStore.getConversation(activeConversationId.value) ?? null,
  );

  const allNumCtxOptions = computed(() =>
    modelsStore.numCtxOptions.map(String),
  );

  const contextOptions = computed(() => {
    if (modelsStore.modelsLoading) return [];
    const contextLength = selectedModelDetails.value?.context_length;
    if (!contextLength) return allNumCtxOptions.value;
    return allNumCtxOptions.value.filter(
      (option) => Number(option) <= contextLength,
    );
  });

  const currentNumCtx = computed(() => activeConversation.value?.numCtx || '');

  const defaultNumCtx = computed(
    () => contextOptions.value.at(-1) || modelsStore.defaultNumCtx || '',
  );

  function selectNumCtx(ctx: string) {
    let sid = activeConversationId.value;
    if (!sid) {
      const conversation = catalog.ensureConversation();
      sid = conversation.id;
    }
    const maxCtx = selectedModelDetails.value?.context_length;
    if (maxCtx && Number(ctx) > maxCtx) ctx = String(maxCtx);
    void configuration.patchConversation(sid, { numCtx: ctx });
  }

  return {
    contextOptions,
    currentNumCtx,
    defaultNumCtx,
    selectNumCtx,
  };
}
