import { buildImageSelectionSnapshot } from '@/components/chat/composables/helpers/build-image-selection-snapshot.helper';
import { mapExchangeToFork } from '@/components/chat/composables/helpers/map-exchange-to-fork.helper';
import { selectSettledForkExchanges } from '@/components/chat/composables/helpers/select-settled-fork-exchanges.helper';
import type {
  Conversation,
  Exchange,
} from '@/stores/chat/conversation/conversation.model';
import { createConversation } from '@/stores/chat/conversation/factories/create-conversation.factory';
import { createId } from '@/utils/create-id/create-id.helper';

interface CreateConversationForkParams {
  source: Conversation;
  title: string;
  triggeringRequestId: string;
  sessionId: string;
  /** Stable target identity used to resume a partially completed fork. */
  conversationId?: string;
}

function attachmentHashes(exchanges: Exchange[]): Set<string> {
  return new Set(
    exchanges.flatMap((exchange) => [
      ...(exchange.images?.map((image) => image.hash) ?? []),
      ...(exchange.documents?.map((document) => document.hash) ?? []),
    ]),
  );
}

/** Create an independent whole-conversation fork without mutating its source. */
export function createConversationFork(
  params: CreateConversationForkParams,
): Conversation | undefined {
  const { source, title, triggeringRequestId, sessionId, conversationId } =
    params;
  const settled = selectSettledForkExchanges(
    source.exchanges,
    triggeringRequestId,
  );
  if (settled.length === 0) return undefined;
  const settledSet = new Set(settled);
  const excluded = source.exchanges.filter(
    (exchange) => !settledSet.has(exchange),
  );

  const fork = createConversation(title, {
    conversationId,
    type: source.type,
    event: createId(),
    roomId: '',
    model: source.model,
    task: source.task,
    numCtx: source.numCtx,
    think: source.think,
    stream: source.stream,
    obsidianAutoSave: source.obsidianAutoSave,
  });
  const requestIds = new Map<string, string>();
  for (const exchange of settled) {
    if (exchange.requestId) requestIds.set(exchange.requestId, createId());
  }

  fork.exchanges = settled.map((exchange) =>
    mapExchangeToFork({
      exchange,
      exchangeId: createId(),
      requestIds,
      sourceSessionId: sessionId,
      sourceConversationId: source.conversationId,
      targetSessionId: sessionId,
      targetConversationId: fork.conversationId,
      event: fork.event,
      roomId: fork.roomId,
    }),
  );

  const excludedHashes = attachmentHashes(excluded);
  const retainedHashes = attachmentHashes(settled);
  const isExcludedOnly = (hash: string) =>
    excludedHashes.has(hash) && !retainedHashes.has(hash);
  fork.uploadedImages = source.uploadedImages
    .filter(
      (image) =>
        !isExcludedOnly(image.hash) &&
        (!image.parentHash || !isExcludedOnly(image.parentHash)),
    )
    .map((image) => ({ ...image, conversationId: fork.conversationId }));
  fork.uploadedDocuments = source.uploadedDocuments
    .filter((document) => !isExcludedOnly(document.hash))
    .map((document) => ({
      ...document,
      conversationId: fork.conversationId,
    }));
  fork.imageSelectionSnapshot = buildImageSelectionSnapshot(
    fork.uploadedImages,
    fork.conversationId,
  );

  const excludedNames = new Set(
    excluded.flatMap((exchange) => [
      ...(exchange.images?.map((image) => image.name ?? '') ?? []),
      ...(exchange.documents?.map((document) => document.name) ?? []),
    ]),
  );
  const retainedNames = new Set(
    settled.flatMap((exchange) => [
      ...(exchange.images?.map((image) => image.name ?? '') ?? []),
      ...(exchange.documents?.map((document) => document.name) ?? []),
    ]),
  );
  fork.savedFileInfos = source.savedFileInfos
    .filter(
      (file) => !excludedNames.has(file.name) || retainedNames.has(file.name),
    )
    .map((file) => ({ ...file }));

  return fork;
}
