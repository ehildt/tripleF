import { deleteUploadedObject } from '@/api/object-storage.api';
import { useConversationCatalog } from '@/components/chat/composables/use-conversation-catalog';
import { useConversationPersistence } from '@/components/chat/composables/use-conversation-persistence';
import { useConversationSession } from '@/components/chat/shared/composables/use-conversation-session';
import { usePendingAttachments } from '@/components/chat/shared/composables/use-pending-attachments';
import { useSocket } from '@/composables/use-socket/use-socket';
import { useToast } from '@/composables/use-toast/use-toast';
import { i18n } from '@/i18n/i18n';
import type {
  Conversation,
  UploadedImage,
} from '@/stores/chat/conversation/conversation.model';
import { useConversationStore } from '@/stores/chat/conversation/conversation.store';
import { hasUploadedImageReference } from '@/stores/chat/conversation/helpers/has-uploaded-image-reference.helper';
import { partitionConversationContext } from '@/stores/chat/conversation/helpers/partition-conversation-context.helper';
import { useMergeSelectionStore } from '@/stores/chat/conversation/merge-selection/merge-selection.store';

import { isSocketEventInUse } from '../shared/helpers/is-socket-event-in-use.helper';
import { isSocketShared } from '../shared/helpers/is-socket-shared.helper';
import { useSocketSubscriptions } from './use-socket-subscriptions';

/** Delete durable conversation state, then release its unreferenced resources. */
export function useDeleteConversation() {
  const conversationStore = useConversationStore();
  const conversationSession = useConversationSession();
  const mergeSelectionStore = useMergeSelectionStore();
  const catalog = useConversationCatalog();
  const persistence = useConversationPersistence();
  const toast = useToast();
  const { clearPendingFiles } = usePendingAttachments();
  const socketStore = useSocket();
  const { subscriptions, removeSubscriptionByEventRoom } =
    useSocketSubscriptions();

  function leaveConversationSockets(conversation: Conversation): void {
    const socketBindings = [
      ...(conversation.event
        ? [{ event: conversation.event, roomId: conversation.roomId ?? '' }]
        : []),
      ...(conversation.subscriptions ?? []),
    ];
    for (const { event, roomId } of socketBindings) {
      if (!event) continue;
      if (
        isSocketShared(
          conversationStore.conversations,
          conversation.id,
          event,
          roomId,
        )
      ) {
        continue;
      }
      if (roomId) socketStore.closeRoom(event, roomId);
      removeSubscriptionByEventRoom(event, roomId);
      if (
        !isSocketEventInUse(
          conversationStore.conversations,
          subscriptions.value,
          conversation.id,
          event,
        )
      ) {
        socketStore.closeEvent(event);
      }
    }
  }

  async function deleteUnreferencedImages(
    conversationStoreId: string,
    serverConversationId: string,
    images: UploadedImage[],
  ): Promise<void> {
    for (const image of images) {
      const stillReferenced = hasUploadedImageReference(
        conversationStore.getConversation(conversationStoreId),
        image.hash,
        serverConversationId,
      );
      if (stillReferenced) continue;
      try {
        await deleteUploadedObject(
          conversationStoreId,
          serverConversationId,
          image.hash,
        );
      } catch {
        // Object may already be gone or storage unreachable.
      }
    }
  }

  async function deleteConversation(id: string): Promise<void> {
    const conversation = conversationStore.getConversation(id);
    if (!conversation) return;

    const loaded = await catalog.loadConversationForWrite(id);
    if (!loaded) return;
    const serverConversationId = loaded.conversationId;
    const partition = partitionConversationContext(
      loaded,
      serverConversationId,
    );
    const recordRemoved = partition.exchanges.length === 0;

    try {
      if (recordRemoved) {
        await persistence.removeConversationLocally(serverConversationId, true);
        if (loaded.type === 'persistent') {
          await persistence.deletePersistentConversation(
            serverConversationId,
            true,
          );
        }
      } else {
        const remainingConversation: Conversation = {
          ...loaded,
          exchanges: partition.exchanges,
          uploadedImages: partition.uploadedImages,
          subscriptions: [],
        };
        await persistence.persistConversation(remainingConversation, true);
      }
    } catch {
      // Durable deletion failed before any visible or socket state changed.
      toast.error(i18n.global.t('toast.conversationDeleteFailed'));
      return;
    }

    const result = conversationStore.deleteConversationContext(
      id,
      serverConversationId,
    );
    if (!result) return;
    leaveConversationSockets(loaded);
    if (!result.recordRemoved) {
      conversationStore.setSubscriptions(id, []);
    }
    mergeSelectionStore.clearMergeSelection(id);
    if (
      result.recordRemoved &&
      conversationSession.activeConversationId.value === id
    ) {
      conversationSession.setActiveConversationId(
        conversationStore.conversations[0]?.id ?? null,
      );
    }

    await deleteUnreferencedImages(
      id,
      serverConversationId,
      result.removedImages,
    );

    clearPendingFiles({
      parentConversationId: id,
      conversationId: serverConversationId,
    });
  }

  return { deleteConversation };
}
