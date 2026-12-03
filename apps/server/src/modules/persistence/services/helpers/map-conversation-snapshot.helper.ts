import type { ConversationSnapshot } from '../conversation.service.types.js';

/** Latest conversation-ledger row accepted by the snapshot mapper. */
type ConversationTurnRow = {
  /** Server-owned conversation identifier. */
  conversationId: string;
  /** Display title stored on the latest turn. */
  title?: string | null;
  /** Last mutation time stored on the latest turn. */
  updatedAt?: Date;
  /** Serialized conversation content containing snapshot overrides. */
  content: unknown;
};

/** Project a latest-turn row into the conversation snapshot shape. */
export function mapConversationSnapshot(
  turn: ConversationTurnRow,
): ConversationSnapshot {
  const content = (turn.content ?? {}) as Record<string, unknown>;
  return {
    id: typeof content.id === 'string' ? content.id : turn.conversationId,
    conversationId: turn.conversationId,
    title: turn.title,
    updatedAt: turn.updatedAt,
    type: (content.type as ConversationSnapshot['type']) ?? 'temporary',
    event: content.event as string | undefined,
    roomId: content.roomId as string | undefined,
    numCtx: content.numCtx as string | undefined,
    stream: content.stream as boolean | undefined,
    ...(typeof content.obsidianAutoSave === 'boolean'
      ? { obsidianAutoSave: content.obsidianAutoSave }
      : {}),
    ...(typeof content.obsidianWorkingNotePath === 'string'
      ? { obsidianWorkingNotePath: content.obsidianWorkingNotePath }
      : {}),
    ...(typeof content.obsidianConversationFolder === 'string'
      ? { obsidianConversationFolder: content.obsidianConversationFolder }
      : {}),
    subscriptions: content.subscriptions as
      ConversationSnapshot['subscriptions'] | undefined,
    contextUsagePercent:
      typeof content.contextUsagePercent === 'string'
        ? content.contextUsagePercent
        : null,
  };
}
