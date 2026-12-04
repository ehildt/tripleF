import {
  deleteConversation,
  fetchConversations,
  pruneConversationPair,
  saveConversation,
} from '@/api/conversations.api';
import type {
  Conversation,
  PersistedConversation,
} from '@/stores/chat/conversation/conversation.model';
import { fromConversationSnapshot } from '@/stores/chat/conversation/factories/from-conversation-snapshot.factory';
import { fromPersistedConversation } from '@/stores/chat/conversation/helpers/from-persisted-conversation.helper';
import { getLatestRequestId } from '@/stores/chat/conversation/helpers/get-latest-request-id.helper';
import { getTemporaryRetentionState } from '@/stores/chat/conversation/helpers/get-temporary-retention-state.helper';
import { toPersistedConversation } from '@/stores/chat/conversation/helpers/to-persisted-conversation.helper';
import { TEMPORARY_GRACE_PERIOD_MS } from '@/stores/chat/conversation/temporary-conversation-retention.constant';
import type { ConversationPairPruneRequest } from '@/types/conversation.model';
import { getPersistentSocketSessionId } from '@/utils/get-persistent-socket-session-id/get-persistent-socket-session-id.helper';

import { temporaryConversationsDb } from './persistence/temporary-conversations.db';
import type { ConversationPersistenceSurface } from './use-conversation-persistence.types';

/** One queued persistence operation and its coalescing/error policy. */
interface PersistenceOperation {
  /** Executes the storage write. */
  run: () => Promise<unknown>;
  /** Whether an adjacent pending save may be replaced by this operation. */
  coalesceSave: boolean;
  /** Distinguishes storage transitions that must not be coalesced. */
  coalesceKey: string;
  /** Reject this operation's caller when its write fails. */
  requireSuccess?: boolean;
  /** Optional failure reporter that keeps the ordered channel alive. */
  onError?: (error: unknown) => void;
}

/** Completion and error policy for one caller sharing a queued operation. */
interface PersistenceWaiter {
  /** Complete the caller successfully. */
  resolve: () => void;
  /** Reject a strict caller with the storage failure. */
  reject: (error: unknown) => void;
  /** Whether this caller requires a rejected promise on failure. */
  requireSuccess: boolean;
  /** Optional failure reporter for this caller. */
  onError?: (error: unknown) => void;
}

/** One operation and every caller whose completion depends on it. */
interface QueuedPersistenceOperation extends PersistenceOperation {
  /** Callers to settle after this operation finishes. */
  waiters: PersistenceWaiter[];
}

/** Pending operations and completion promise for one conversation. */
interface PersistenceChannel {
  /** Operations waiting behind the currently running write. */
  pending: QueuedPersistenceOperation[];
  /** Resolves after the channel has drained completely. */
  tail: Promise<void>;
}

/** One ordered channel per stable conversation id, shared by every caller. */
const channels = new Map<string, PersistenceChannel>();

function reportPersistenceFailure(action: string, error: unknown): void {
  console.warn(`Failed to ${action}:`, error);
}

function toServerConversation(
  content: PersistedConversation,
): PersistedConversation {
  const serverContent = { ...content };
  delete serverContent.expiresAt;
  delete serverContent.graceExpiresAt;
  return serverContent;
}

async function drainConversationWrites(
  conversationId: string,
  channel: PersistenceChannel,
): Promise<void> {
  while (channel.pending.length > 0) {
    const operation = channel.pending.shift()!;
    try {
      await operation.run();
      for (const waiter of operation.waiters) waiter.resolve();
    } catch (error) {
      for (const waiter of operation.waiters) {
        waiter.onError?.(error);
        if (waiter.requireSuccess) {
          waiter.reject(error);
        } else {
          waiter.resolve();
        }
      }
    }
  }
  if (channels.get(conversationId) === channel) {
    channels.delete(conversationId);
  }
}

function enqueueConversationWrite(
  conversationId: string,
  operation: PersistenceOperation,
): Promise<void> {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const result = new Promise<void>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  // Strict writes can be awaited by workflows, while fire-and-forget callers
  // must not produce unhandled rejections when they intentionally ignore it.
  void result.catch(() => undefined);

  const queued: QueuedPersistenceOperation = {
    ...operation,
    waiters: [
      {
        resolve,
        reject,
        requireSuccess: operation.requireSuccess ?? false,
        onError: operation.onError,
      },
    ],
  };
  const existing = channels.get(conversationId);
  if (existing) {
    const last = existing.pending.at(-1);
    if (
      operation.coalesceSave &&
      last?.coalesceSave &&
      operation.coalesceKey === last.coalesceKey
    ) {
      queued.waiters.unshift(...last.waiters);
      existing.pending[existing.pending.length - 1] = queued;
    } else {
      existing.pending.push(queued);
    }
    return result;
  }

  const channel: PersistenceChannel = {
    pending: [queued],
    tail: Promise.resolve(),
  };
  channels.set(conversationId, channel);
  channel.tail = drainConversationWrites(conversationId, channel);
  return result;
}

async function loadTemporaryConversations(): Promise<PersistedConversation[]> {
  try {
    return await temporaryConversationsDb.temporaryConversations.toArray();
  } catch (error) {
    reportPersistenceFailure('load temporary conversations', error);
    return [];
  }
}

async function restoreTemporaryConversation(
  persisted: PersistedConversation,
  retentionMinutes: number,
  now: number,
): Promise<Conversation | undefined> {
  const retentionState = getTemporaryRetentionState(
    persisted,
    retentionMinutes,
    now,
  );
  if (retentionState === 'prunable') return undefined;

  if (retentionState === 'locked' && persisted.graceExpiresAt === undefined) {
    persisted.graceExpiresAt = now + TEMPORARY_GRACE_PERIOD_MS;
    try {
      await temporaryConversationsDb.temporaryConversations.put(persisted);
    } catch (error) {
      reportPersistenceFailure('initialize temporary grace period', error);
    }
  }
  return fromPersistedConversation(persisted);
}

/** Own conversation storage I/O, write ordering, and local retention policy. */
export function useConversationPersistence(): ConversationPersistenceSurface {
  async function pruneTemporaryConversations(ids: string[]): Promise<void> {
    try {
      await temporaryConversationsDb.temporaryConversations.bulkDelete(ids);
    } catch (error) {
      reportPersistenceFailure(
        'prune superseded or expired temporary conversations',
        error,
      );
    }
  }

  async function loadConversations(
    retentionMinutes: number,
  ): Promise<Conversation[]> {
    const now = Date.now();
    const sessionId = getPersistentSocketSessionId();
    const persistent: Conversation[] = [];
    const persistentConversationIds = new Set<string>();
    try {
      const snapshots = await fetchConversations(sessionId);
      for (const snapshot of snapshots) {
        if (snapshot.type !== 'persistent') continue;
        persistent.push(fromConversationSnapshot(snapshot));
        persistentConversationIds.add(snapshot.conversationId);
      }
    } catch {
      // Offline — the persistent list stays empty.
    }

    const temporary: Conversation[] = [];
    const prunableLocalIds: string[] = [];
    for (const persisted of await loadTemporaryConversations()) {
      // A successful pin makes the server copy authoritative. This also
      // cleans up a stale local row if its follow-up local deletion failed.
      if (persistentConversationIds.has(persisted.conversationId)) {
        prunableLocalIds.push(persisted.conversationId);
        continue;
      }
      const restored = await restoreTemporaryConversation(
        persisted,
        retentionMinutes,
        now,
      );
      if (restored) {
        temporary.push(restored);
      } else {
        prunableLocalIds.push(persisted.conversationId);
      }
    }
    if (prunableLocalIds.length) {
      await pruneTemporaryConversations(prunableLocalIds);
    }

    return [...temporary, ...persistent];
  }

  async function loadTemporaryConversation(
    conversationId: string,
  ): Promise<PersistedConversation | undefined> {
    try {
      return await temporaryConversationsDb.temporaryConversations.get(
        conversationId,
      );
    } catch {
      return undefined;
    }
  }

  function persistConversation(
    conversation: Conversation,
    requireSuccess = false,
  ): Promise<void> {
    // Capture a plain snapshot synchronously: later reactive mutations must
    // not change this write, and Dexie must never receive Vue proxies.
    const content = toPersistedConversation(conversation);
    conversation.contextUsagePercent = content.contextUsagePercent;
    const requestId = getLatestRequestId(conversation);
    const type = conversation.type;
    const sessionId =
      type === 'persistent' ? getPersistentSocketSessionId() : undefined;
    return enqueueConversationWrite(conversation.conversationId, {
      coalesceSave: true,
      coalesceKey: `save:${type}:${sessionId ?? 'browser'}`,
      requireSuccess,
      run: async () => {
        if (type === 'persistent') {
          await saveConversation(
            sessionId!,
            content.conversationId,
            requestId,
            toServerConversation(content),
          );
          return;
        }
        await temporaryConversationsDb.temporaryConversations.put(content);
      },
      onError: (error) =>
        reportPersistenceFailure(`persist ${type} conversation`, error),
    });
  }

  function prunePersistentConversationPair(
    conversation: Conversation,
    requestId: string | undefined,
    exchangeIds: string[],
  ): Promise<void> {
    const content = toPersistedConversation(conversation);
    const sessionId = getPersistentSocketSessionId();
    const request: ConversationPairPruneRequest = {
      sessionId,
      conversationId: content.conversationId,
      requestId,
      latestRequestId: getLatestRequestId(conversation),
      exchangeIds,
      content: toServerConversation(content),
    };
    conversation.contextUsagePercent = content.contextUsagePercent;
    return enqueueConversationWrite(conversation.conversationId, {
      coalesceSave: false,
      coalesceKey: `prune:${sessionId}:${requestId ?? 'legacy'}`,
      requireSuccess: true,
      run: () => pruneConversationPair(request),
      onError: (error) =>
        reportPersistenceFailure('prune persistent conversation pair', error),
    });
  }

  function removeConversationLocally(
    conversationId: string,
    requireSuccess = false,
  ): Promise<void> {
    return enqueueConversationWrite(conversationId, {
      coalesceSave: false,
      coalesceKey: 'delete-local',
      requireSuccess,
      run: async () => {
        await temporaryConversationsDb.temporaryConversations.delete(
          conversationId,
        );
      },
      onError: (error) =>
        reportPersistenceFailure('remove temporary conversation', error),
    });
  }

  function deletePersistentConversation(
    conversationId: string,
    requireSuccess = false,
  ): Promise<void> {
    const sessionId = getPersistentSocketSessionId();
    return enqueueConversationWrite(conversationId, {
      coalesceSave: false,
      coalesceKey: 'delete-server',
      requireSuccess,
      run: () => deleteConversation(sessionId, conversationId),
      onError: (error) =>
        reportPersistenceFailure('delete persistent conversation', error),
    });
  }

  async function whenConversationPersistenceSettled(
    conversationId: string,
  ): Promise<void> {
    await channels.get(conversationId)?.tail;
  }

  return {
    loadConversations,
    loadTemporaryConversation,
    persistConversation,
    prunePersistentConversationPair,
    removeConversationLocally,
    deletePersistentConversation,
    whenConversationPersistenceSettled,
  };
}
