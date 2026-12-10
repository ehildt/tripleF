import { watch } from 'vue';

import { fetchConversation } from '@/api/conversations.api';
import { LAST_ACTIVE_CONVERSATION_KEY } from '@/components/chat/composables/conversation-catalog.constant';
import type { ConversationCatalogSurface } from '@/components/chat/composables/use-conversation-catalog.types';
import { useConversationPersistence } from '@/components/chat/composables/use-conversation-persistence';
import { useConversationSession } from '@/components/chat/shared/composables/use-conversation-session';
import { useToast } from '@/composables/use-toast/use-toast';
import { i18n } from '@/i18n/i18n';
import type {
  Conversation,
  ConversationType,
  PersistedConversation,
} from '@/stores/chat/conversation/conversation.model';
import { useConversationStore } from '@/stores/chat/conversation/conversation.store';
import { createConversation } from '@/stores/chat/conversation/factories/create-conversation.factory';
import { clearPendingTopicDrift } from '@/stores/chat/conversation/helpers/clear-pending-topic-drift.helper';
import { fromPersistedConversation } from '@/stores/chat/conversation/helpers/from-persisted-conversation.helper';
import { getTemporaryConversationExpiry } from '@/stores/chat/conversation/helpers/get-temporary-conversation-expiry.helper';
import { getTemporaryRetentionState } from '@/stores/chat/conversation/helpers/get-temporary-retention-state.helper';
import { TEMPORARY_EXTENSION_MS } from '@/stores/chat/conversation/temporary-conversation-retention.constant';
import { useConversationSettingsStore } from '@/stores/chat/conversation-settings/conversation-settings.store';
import type { MergedConversation } from '@/types/conversation.model';
import { createId } from '@/utils/create-id/create-id.helper';
import { getPersistentSocketSessionId } from '@/utils/get-persistent-socket-session-id/get-persistent-socket-session-id.helper';

/** Full-content loads are joined across every catalog consumer. */
const inFlightLoads = new Map<string, Promise<boolean>>();

/** Own catalog I/O, restore/load coordination, creation, and pin workflows. */
export function useConversationCatalog(): ConversationCatalogSurface {
  const conversationStore = useConversationStore();
  const conversationSession = useConversationSession();
  const persistence = useConversationPersistence();
  const toast = useToast();

  function activateRestoredConversation(
    conversation: Conversation | undefined,
  ): void {
    if (conversation && conversationSession.activeConversationId.value === null)
      conversationSession.setActiveConversationId(conversation.id);
  }

  async function applyRestoredConversation(
    savedId: string,
    fetchPromise: Promise<MergedConversation | null>,
    listSettled: Promise<void>,
  ): Promise<boolean> {
    let merged: MergedConversation | null;

    try {
      merged = await fetchPromise;
    } catch {
      await listSettled;
      const stub = conversationStore.conversations.find(
        (conversation) => conversation.conversationId === savedId,
      );
      activateRestoredConversation(stub);
      return false;
    }

    await listSettled;

    if (!merged) {
      const stub = conversationStore.conversations.find(
        (conversation) => conversation.conversationId === savedId,
      );
      if (stub) activateRestoredConversation(stub);
      else localStorage.removeItem(LAST_ACTIVE_CONVERSATION_KEY);
      return false;
    }

    const loaded = fromPersistedConversation({
      ...(merged.content as unknown as PersistedConversation),
      conversationId: merged.conversationId,
    });

    activateRestoredConversation(
      conversationStore.applyLoadedConversation(savedId, loaded),
    );

    return true;
  }

  async function loadConversationStubs(): Promise<void> {
    const stubs = await persistence.loadConversations(
      useConversationSettingsStore().temporaryRetentionMinutes,
    );
    conversationStore.mergeConversationStubs(stubs);
  }

  async function bootstrapConversations(): Promise<void> {
    const sessionId = getPersistentSocketSessionId();
    const savedId = localStorage.getItem(LAST_ACTIVE_CONVERSATION_KEY);
    const listSettled = loadConversationStubs();

    const savedLocal = savedId
      ? await persistence.loadTemporaryConversation(savedId)
      : undefined;

    const savedIsLocal = savedLocal !== undefined;
    const restoreApply =
      savedId && !savedIsLocal
        ? applyRestoredConversation(
            savedId,
            fetchConversation(sessionId, savedId),
            listSettled,
          )
        : null;

    if (savedId && restoreApply) inFlightLoads.set(savedId, restoreApply);

    await listSettled;

    if (!savedId) return;

    if (savedIsLocal) {
      const restored = conversationStore.conversations.find(
        (conversation) => conversation.conversationId === savedId,
      );
      activateRestoredConversation(restored);
      if (
        !restored &&
        getTemporaryRetentionState(
          savedLocal,
          useConversationSettingsStore().temporaryRetentionMinutes,
          Date.now(),
        ) === 'prunable'
      )
        localStorage.removeItem(LAST_ACTIVE_CONVERSATION_KEY);

      return;
    }

    const joined = inFlightLoads.get(savedId);
    if (!joined) return;
    try {
      await joined;
    } finally {
      inFlightLoads.delete(savedId);
    }
  }

  function watchActiveConversationBookmark(): void {
    watch(
      () => conversationSession.activeConversationId.value,
      (id) => {
        if (!id) {
          localStorage.removeItem(LAST_ACTIVE_CONVERSATION_KEY);
          return;
        }
        const conversation = conversationStore.getConversation(id);
        localStorage.setItem(
          LAST_ACTIVE_CONVERSATION_KEY,
          conversation?.conversationId ?? id,
        );
      },
    );
  }

  async function loadConversation(
    conversationStoreId: string,
  ): Promise<boolean> {
    const conversation = conversationStore.getConversation(conversationStoreId);
    if (!conversation || conversation.loaded) return true;
    const inFlight = inFlightLoads.get(conversation.conversationId);
    if (inFlight) return inFlight;

    const promise = (async () => {
      try {
        const sessionId = getPersistentSocketSessionId();
        const merged = await fetchConversation(
          sessionId,
          conversation.conversationId,
        );
        if (!merged) return false;
        const loaded = fromPersistedConversation({
          ...(merged.content as unknown as PersistedConversation),
          conversationId: merged.conversationId,
        });
        conversationStore.applyLoadedConversation(
          conversation.conversationId,
          loaded,
        );
        return true;
      } catch {
        return false;
      }
    })();

    inFlightLoads.set(conversation.conversationId, promise);

    try {
      return await promise;
    } finally {
      inFlightLoads.delete(conversation.conversationId);
    }
  }

  async function loadConversationForWrite(
    conversationStoreId: string,
  ): Promise<Conversation | undefined> {
    const conversation = conversationStore.getConversation(conversationStoreId);
    if (!conversation) return undefined;
    if (conversation.loaded) return conversation;
    const ok = await loadConversation(conversationStoreId);
    if (!ok) return undefined;
    return conversationStore.getConversation(conversationStoreId);
  }

  function ensureConversation(): Conversation {
    const existing = conversationSession.activeConversationId.value
      ? conversationStore.getConversation(
          conversationSession.activeConversationId.value,
        )
      : undefined;
    if (existing) return existing;

    const conversationId = createId();
    const conversation = createConversation(
      i18n.global.t('common.newConversation'),
      {
        type: 'temporary',
        event: conversationId,
        conversationId,
      },
    );

    conversationStore.insertConversation(conversation);
    conversationSession.setActiveConversationId(conversation.id);
    void persistence.persistConversation(conversation);
    return conversation;
  }

  function createNewConversation(
    type: ConversationType = 'temporary',
    event?: string,
    roomId?: string,
    initial: Partial<Conversation> = {},
  ): Conversation {
    const conversation = createConversation(
      i18n.global.t('common.newConversation'),
      {
        ...initial,
        type,
        event: event || createId(),
        roomId: roomId || '',
      },
    );

    conversationStore.insertConversation(conversation);
    conversationSession.setActiveConversationId(conversation.id);
    void persistence.persistConversation(conversation);
    return conversation;
  }

  function restoreConversation(conversation: Conversation): Conversation {
    const existing = conversationStore.conversations.find(
      (candidate) => candidate.conversationId === conversation.conversationId,
    );

    if (existing) return existing;
    conversationStore.insertConversation(conversation);
    void persistence.persistConversation(conversation);
    return conversation;
  }

  function setActiveConversation(conversationStoreId: string): void {
    if (conversationStore.getConversation(conversationStoreId))
      conversationSession.setActiveConversationId(conversationStoreId);

    void loadConversation(conversationStoreId);
  }

  async function renameConversation(
    conversationStoreId: string,
    title: string,
  ): Promise<void> {
    const current = conversationStore.getConversation(conversationStoreId);
    const conversation = current?.loaded
      ? current
      : await loadConversationForWrite(conversationStoreId);
    if (!conversation) return;
    conversationStore.renameConversation(conversationStoreId, title);
    conversationStore.setTopicDrift(
      conversationStoreId,
      clearPendingTopicDrift(conversation.topicDrift),
    );
    await persistence.persistConversation(conversation);
  }

  async function extendTemporaryConversation(
    conversationStoreId: string,
  ): Promise<void> {
    const conversation = conversationStore.getConversation(conversationStoreId);
    if (!conversation || conversation.type !== 'temporary') return;

    const previousExpiresAt = conversation.expiresAt;
    const previousGraceExpiresAt = conversation.graceExpiresAt;
    const now = Date.now();
    const currentExpiry = getTemporaryConversationExpiry(
      conversation,
      useConversationSettingsStore().temporaryRetentionMinutes,
    );
    conversationStore.setTemporaryRetention(
      conversationStoreId,
      Math.max(currentExpiry, now) + TEMPORARY_EXTENSION_MS,
      undefined,
    );

    try {
      await persistence.persistConversation(conversation, true);
    } catch {
      conversationStore.setTemporaryRetention(
        conversationStoreId,
        previousExpiresAt,
        previousGraceExpiresAt,
      );
      toast.error(i18n.global.t('toast.conversationExtensionFailed'));
    }
  }

  async function toggleConversationType(
    conversationStoreId: string,
  ): Promise<void> {
    const current = conversationStore.getConversation(conversationStoreId);
    const conversation = current?.loaded
      ? current
      : await loadConversationForWrite(conversationStoreId);
    if (!conversation) return;
    const previousType = conversation.type;
    const nextType = previousType === 'temporary' ? 'persistent' : 'temporary';
    conversationStore.setConversationType(conversationStoreId, nextType);

    // Write the destination before removing the surviving source copy. If
    // the destination rejects, the original type and durable copy remain.
    try {
      await persistence.persistConversation(conversation, true);
    } catch {
      conversationStore.setConversationType(conversationStoreId, previousType);
      toast.error(i18n.global.t('toast.conversationTypeChangeFailed'));
      return;
    }

    try {
      if (nextType === 'persistent') {
        await persistence.removeConversationLocally(
          conversation.conversationId,
          true,
        );
      } else {
        await persistence.deletePersistentConversation(
          conversation.conversationId,
          true,
        );
      }
    } catch {
      // The destination is already durable, so retain the new type. Any
      // duplicate source copy is reconciled during the next bootstrap.
      toast.error(i18n.global.t('toast.conversationTypeChangeFailed'));
    }
  }

  return {
    bootstrapConversations,
    watchActiveConversationBookmark,
    loadConversation,
    loadConversationForWrite,
    ensureConversation,
    createNewConversation,
    restoreConversation,
    setActiveConversation,
    renameConversation,
    extendTemporaryConversation,
    toggleConversationType,
  };
}
