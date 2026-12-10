import {
  copyConversationObjects,
  listConversationObjectKeys,
} from '@/api/object-storage.api';
import { createConversationFork } from '@/components/chat/composables/factories/create-conversation-fork.factory';
import { useConversationCatalog } from '@/components/chat/composables/use-conversation-catalog';
import { useConversationPersistence } from '@/components/chat/composables/use-conversation-persistence';
import { useConversationSession } from '@/components/chat/shared/composables/use-conversation-session';
import { useSocket } from '@/composables/use-socket/use-socket';
import { useToast } from '@/composables/use-toast/use-toast';
import { i18n } from '@/i18n/i18n';
import type { Conversation } from '@/stores/chat/conversation/conversation.model';
import { useConversationStore } from '@/stores/chat/conversation/conversation.store';
import { getPersistentSocketSessionId } from '@/utils/get-persistent-socket-session-id/get-persistent-socket-session-id.helper';

/** Whole-conversation fork workflow surface. */
interface ForkConversationController {
  forkConversation: (
    conversationStoreId: string,
    title: string,
    triggeringRequestId: string,
    targetConversationId: string,
  ) => Promise<Conversation | undefined>;
  activateForkedConversation: (conversation: Conversation) => void;
}

/** Persist complete forks; the topic workflow activates after source resolution. */
export function useForkConversation(): ForkConversationController {
  const conversationStore = useConversationStore();
  const conversationSession = useConversationSession();
  const catalog = useConversationCatalog();
  const persistence = useConversationPersistence();
  const socket = useSocket();
  const toast = useToast();

  async function copyForkObjects(
    sessionId: string,
    sourceConversationId: string,
    targetConversationId: string,
  ): Promise<void> {
    const sourcePrefix = `images/${sessionId}/${sourceConversationId}/`;
    const targetPrefix = `images/${sessionId}/${targetConversationId}/`;
    const sourceKeys = await listConversationObjectKeys(
      sessionId,
      sourceConversationId,
    );
    if (sourceKeys.length === 0) {
      throw new Error('Referenced source objects are missing');
    }

    const copied = await copyConversationObjects({
      sourceSessionId: sessionId,
      sourceConversationId,
      targetSessionId: sessionId,
      targetConversationId,
    });
    if (copied !== sourceKeys.length) {
      throw new Error('Object storage did not copy the complete source prefix');
    }

    const targetKeys = await listConversationObjectKeys(
      sessionId,
      targetConversationId,
    );
    const relativeTargetKeys = new Set(
      targetKeys.map((key) => key.slice(targetPrefix.length)),
    );
    const complete = sourceKeys.every((key) => {
      const relative = key.slice(sourcePrefix.length);
      return (
        key.startsWith(sourcePrefix) &&
        relative.length > 0 &&
        relativeTargetKeys.has(relative)
      );
    });
    if (!complete || targetKeys.length !== sourceKeys.length) {
      throw new Error('Fork object readback does not match the source prefix');
    }
  }

  async function forkConversation(
    conversationStoreId: string,
    title: string,
    triggeringRequestId: string,
    targetConversationId: string,
  ): Promise<Conversation | undefined> {
    const source = await catalog.loadConversationForWrite(conversationStoreId);
    if (!source) return undefined;

    const existing = conversationStore.conversations.find(
      (conversation) => conversation.conversationId === targetConversationId,
    );
    if (existing) {
      return catalog.loadConversationForWrite(existing.id);
    }

    const sessionId = getPersistentSocketSessionId();
    const fork = createConversationFork({
      source,
      title,
      triggeringRequestId,
      sessionId,
      conversationId: targetConversationId,
    });
    if (!fork) {
      toast.info(i18n.global.t('toast.conversationForkEmpty'));
      return undefined;
    }

    const hasStoredObjects =
      source.uploadedImages.length > 0 ||
      source.uploadedDocuments.length > 0 ||
      JSON.stringify(fork.exchanges).includes('/api/v1/object-storage/');

    try {
      if (hasStoredObjects) {
        if (!source.conversationId) {
          throw new Error('The source conversation has no storage identity');
        }
        await copyForkObjects(
          sessionId,
          source.conversationId,
          fork.conversationId,
        );
      }
      await persistence.persistConversation(fork, true);
    } catch {
      toast.error(i18n.global.t('toast.conversationForkFailed'));
      return undefined;
    }

    conversationStore.insertConversation(fork);
    return fork;
  }

  function activateForkedConversation(conversation: Conversation): void {
    conversationSession.setActiveConversationId(conversation.id);
    socket.ensureSocketConnection();
    socket.listenToEvent(conversation.event);
    if (conversation.roomId) {
      socket.joinRoom(conversation.roomId, conversation.event);
    }
  }

  return { forkConversation, activateForkedConversation };
}
